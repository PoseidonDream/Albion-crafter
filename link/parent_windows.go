//go:build windows

package main

import "os"

// exitWith stops the Link once process pid has gone: the desktop app starts the Link and passes its own
// pid, so closing the app stops it.
func exitWith(pid int) {
	p, err := os.FindProcess(pid)
	if err != nil {
		os.Exit(0)
	}
	go func() {
		_, _ = p.Wait()
		os.Exit(0)
	}()
}
