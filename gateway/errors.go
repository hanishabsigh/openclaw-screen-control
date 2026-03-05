package screencontrol

import (
	"fmt"
	"log"
)

// ErrorType defines types of errors in screen control
type ErrorType string

const (
	ErrorTypeAuth      ErrorType = "AUTH"
	ErrorTypeEncryption ErrorType = "ENCRYPTION"
	ErrorTypeNetwork    ErrorType = "NETWORK"
	ErrorTypeInternal   ErrorType = "INTERNAL"
)

// ScreenControlError represents a screen control service error
type ScreenControlError struct {
	Type    ErrorType
	Message string
	Err     error
}

func (e *ScreenControlError) Error() string {
	if e.Err != nil {
		return fmt.Sprintf("[%s] %s: %v", e.Type, e.Message, e.Err)
	}
	return fmt.Sprintf("[%s] %s", e.Type, e.Message)
}

// LogError logs an error with context
func LogError(errType ErrorType, message string, err error) {
	scErr := &ScreenControlError{
		Type:    errType,
		Message: message,
		Err:     err,
	}
	log.Printf("❌ %s\n", scErr.Error())
}

// LogInfo logs an info message with emoji
func LogInfo(message string) {
	log.Printf("ℹ️  %s\n", message)
}

// LogSuccess logs a success message
func LogSuccess(message string) {
	log.Printf("✅ %s\n", message)
}

// LogWarning logs a warning message
func LogWarning(message string) {
	log.Printf("⚠️  %s\n", message)
}
