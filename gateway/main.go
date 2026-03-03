package main

import (
	"crypto/rand"
	"flag"
	"fmt"
	"log"
)

func main() {
	var (
		addr = flag.String("addr", "127.0.0.1:8545", "Listen address")
	)
	flag.Parse()

	// Generate AES-256 key
	key := [32]byte{}
	if _, err := rand.Read(key[:]); err != nil {
		log.Fatalf("Failed to generate key: %v", err)
	}

	// Create and start server
	server := NewServer(key)
	
	fmt.Printf("🟢 OpenClaw Screen Control Gateway\n")
	fmt.Printf("📡 Listening on %s\n", *addr)
	fmt.Printf("🔒 Encryption: AES-256-GCM\n")
	fmt.Printf("⏱️  Frame rate: 2 FPS max\n")
	fmt.Println()

	if err := server.Listen(*addr); err != nil {
		log.Fatalf("Server error: %v", err)
	}
}
