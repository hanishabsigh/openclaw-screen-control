package screencontrol

import (
	"context"
	"crypto/aes"
	"crypto/cipher"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net"
	"sync"
	"time"

	"google.golang.org/grpc"
)

// Server implements ScreenControlService
type Server struct {
	UnimplementedScreenControlServiceServer
	
	// Session management
	sessions map[string]*StreamSession
	sessionMu sync.RWMutex
	
	// Listener and decryption
	listener net.Listener
	key      [32]byte // AES-256 key
}

// StreamSession represents an active streaming session
type StreamSession struct {
	SessionID      string
	Connected      bool
	StartTime      time.Time
	FrameCount     uint64
	BytesReceived  uint64
	LastFrameTime  time.Time
	StreamMu       sync.Mutex
	FrameBuffer    chan *FramePacket
}

// NewServer creates a new ScreenControlServer
func NewServer(aes256Key [32]byte) *Server {
	return &Server{
		sessions: make(map[string]*StreamSession),
		key:      aes256Key,
	}
}

// StreamFrames handles incoming encrypted frames
func (s *Server) StreamFrames(stream ScreenControlService_StreamFramesServer) error {
	ctx := stream.Context()
	var sessionID string
	
	for {
		select {
		case <-ctx.Done():
			if sessionID != "" {
				s.closeSession(sessionID)
			}
			return ctx.Err()
		default:
		}
		
		// Receive frame packet
		frame, err := stream.Recv()
		if err == io.EOF {
			if sessionID != "" {
				s.closeSession(sessionID)
			}
			return nil
		}
		if err != nil {
			log.Printf("Error receiving frame: %v", err)
			return err
		}
		
		// Extract session ID on first frame
		if sessionID == "" {
			sessionID = frame.SessionId
			s.createSession(sessionID)
		}
		
		// Decrypt frame for validation (optional)
		if err := s.decryptFrame(frame); err != nil {
			log.Printf("Decryption error: %v", err)
			return err
		}
		
		// Update session stats
		session := s.getSession(sessionID)
		if session != nil {
			session.StreamMu.Lock()
			session.FrameCount++
			session.BytesReceived += uint64(len(frame.Data))
			session.LastFrameTime = time.Now()
			session.StreamMu.Unlock()
		}
		
		// Send acknowledgment
		resp := &StreamResponse{
			Status:    "ok",
			FrameId:   fmt.Sprintf("%s_%d", sessionID, frame.SequenceNumber),
			ReceivedAt: time.Now().UnixMilli(),
		}
		
		if err := stream.Send(resp); err != nil {
			log.Printf("Error sending response: %v", err)
			return err
		}
	}
}

// GetStatus returns the status of a streaming session
func (s *Server) GetStatus(ctx context.Context, req *StatusRequest) (*StatusResponse, error) {
	session := s.getSession(req.SessionId)
	if session == nil {
		return &StatusResponse{
			IsStreaming:     false,
			ConnectionStatus: "disconnected",
		}, nil
	}
	
	session.StreamMu.Lock()
	defer session.StreamMu.Unlock()
	
	return &StatusResponse{
		IsStreaming:      session.Connected,
		FramesSent:       session.FrameCount,
		BytesEncrypted:   session.BytesReceived,
		ConnectionStatus: "connected",
		LastFrameTime:    session.LastFrameTime.UnixMilli(),
	}, nil
}

// PauseStream pauses a streaming session
func (s *Server) PauseStream(ctx context.Context, req *PauseRequest) (*PauseResponse, error) {
	session := s.getSession(req.SessionId)
	if session == nil {
		return &PauseResponse{
			Success: false,
			Message: "session not found",
		}, nil
	}
	
	session.StreamMu.Lock()
	session.Connected = false
	session.StreamMu.Unlock()
	
	log.Printf("⏸️  Session %s paused", req.SessionId)
	
	return &PauseResponse{
		Success: true,
		Message: "stream paused",
	}, nil
}

// ResumeStream resumes a paused streaming session
func (s *Server) ResumeStream(ctx context.Context, req *ResumeRequest) (*ResumeResponse, error) {
	session := s.getSession(req.SessionId)
	if session == nil {
		return &ResumeResponse{
			Success: false,
			Message: "session not found",
		}, nil
	}
	
	session.StreamMu.Lock()
	session.Connected = true
	session.StreamMu.Unlock()
	
	log.Printf("▶️  Session %s resumed", req.SessionId)
	
	return &ResumeResponse{
		Success: true,
		Message: "stream resumed",
	}, nil
}

// Listen starts the gRPC server
func (s *Server) Listen(addr string) error {
	listener, err := net.Listen("tcp", addr)
	if err != nil {
		return fmt.Errorf("failed to listen: %v", err)
	}
	s.listener = listener
	
	grpcServer := grpc.NewServer()
	RegisterScreenControlServiceServer(grpcServer, s)
	
	log.Printf("🟢 Screen Control Server listening on %s", addr)
	
	return grpcServer.Serve(listener)
}

// Private methods

func (s *Server) createSession(sessionID string) {
	s.sessionMu.Lock()
	defer s.sessionMu.Unlock()
	
	s.sessions[sessionID] = &StreamSession{
		SessionID:   sessionID,
		Connected:   true,
		StartTime:   time.Now(),
		FrameBuffer: make(chan *FramePacket, 10),
	}
	
	log.Printf("✅ Session %s created", sessionID)
}

func (s *Server) getSession(sessionID string) *StreamSession {
	s.sessionMu.RLock()
	defer s.sessionMu.RUnlock()
	
	return s.sessions[sessionID]
}

func (s *Server) closeSession(sessionID string) {
	s.sessionMu.Lock()
	defer s.sessionMu.Unlock()
	
	if session, exists := s.sessions[sessionID]; exists {
		session.Connected = false
		close(session.FrameBuffer)
		delete(s.sessions, sessionID)
		
		log.Printf("🔴 Session %s closed (%d frames, %d bytes)",
			sessionID, session.FrameCount, session.BytesReceived)
	}
}

func (s *Server) decryptFrame(frame *FramePacket) error {
	// Extract nonce and ciphertext from frame.Data
	// Format: [ciphertext...][tag (16 bytes)][nonce (12 bytes)]
	
	if len(frame.Data) < 28 { // minimum: 16 (tag) + 12 (nonce)
		return fmt.Errorf("invalid frame size: %d", len(frame.Data))
	}
	
	nonceSize := 12
	tagSize := 16
	ciphertextLen := len(frame.Data) - tagSize - nonceSize
	
	ciphertext := frame.Data[:ciphertextLen]
	tag := frame.Data[ciphertextLen : ciphertextLen+tagSize]
	nonce := frame.Data[ciphertextLen+tagSize:]
	
	// Create cipher block
	block, err := aes.NewCipher(s.key[:])
	if err != nil {
		return fmt.Errorf("failed to create cipher: %v", err)
	}
	
	// Create GCM mode
	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return fmt.Errorf("failed to create GCM: %v", err)
	}
	
	// Verify and decrypt (tag is included in ciphertext for standard GCM)
	// In this implementation, we assume tag is separate for flexibility
	plaintext := make([]byte, len(ciphertext))
	plaintext, err = gcm.Open(plaintext[:0], nonce, append(ciphertext, tag...), nil)
	if err != nil {
		return fmt.Errorf("decryption failed: %v", err)
	}
	
	// Validate plaintext structure
	var validated map[string]interface{}
	if err := json.Unmarshal(plaintext, &validated); err != nil {
		// If it's not JSON, that's fine (raw frame data)
		return nil
	}
	
	return nil
}
