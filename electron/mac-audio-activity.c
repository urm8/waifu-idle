#include <CoreAudio/CoreAudio.h>
#include <stdio.h>

int main(void) {
  AudioDeviceID outputDevice = kAudioObjectUnknown;
  UInt32 size = sizeof(outputDevice);
  AudioObjectPropertyAddress address = {
    kAudioHardwarePropertyDefaultOutputDevice,
    kAudioObjectPropertyScopeGlobal,
    kAudioObjectPropertyElementMain
  };

  OSStatus status = AudioObjectGetPropertyData(
    kAudioObjectSystemObject,
    &address,
    0,
    NULL,
    &size,
    &outputDevice
  );

  if (status != noErr || outputDevice == kAudioObjectUnknown) {
    puts("0");
    return 0;
  }

  UInt32 isRunning = 0;
  size = sizeof(isRunning);
  address.mSelector = kAudioDevicePropertyDeviceIsRunningSomewhere;
  address.mScope = kAudioDevicePropertyScopeOutput;
  address.mElement = kAudioObjectPropertyElementMain;

  status = AudioObjectGetPropertyData(
    outputDevice,
    &address,
    0,
    NULL,
    &size,
    &isRunning
  );

  puts(status == noErr && isRunning ? "1" : "0");
  return 0;
}
