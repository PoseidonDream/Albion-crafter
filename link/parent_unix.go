//go:build !windows

package main

import (
	"errors"
	"os"
	"syscall"
	"time"
)

// exitWith stops the Link once process pid has gone: the desktop app starts the Link (as root on macOS and
// Linux, where reading the game's traffic needs it) and passes its own pid, so closing the app stops it.
func exitWith(pid int) {
	go func() {
		for range time.Tick(3 * time.Second) {
			if err := syscall.Kill(pid, 0); errors.Is(err, syscall.ESRCH) {
				os.Exit(0)
			}
		}
	}()
}
