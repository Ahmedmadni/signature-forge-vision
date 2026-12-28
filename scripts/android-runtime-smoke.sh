#!/usr/bin/env bash
set -euo pipefail

# Install the exact debug APK already verified/uploaded by the same CI run.
APK="android/app/build/outputs/apk/debug/app-debug.apk"
TEST_APK="android/app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk"
RESULT_DIR="android-runtime-smoke"
mkdir -p "$RESULT_DIR"
sha256sum -c "$RUNNER_TEMP/waqqi-debug-apk.sha256"
sha256sum "$APK" | tee "$RESULT_DIR/apk-sha256.txt"

adb wait-for-device
# Prevent the remote-shell launch from touching production during this native
# smoke. The scanner hardware/Google module and hosted UI are real-device gates.
adb shell cmd connectivity airplane-mode enable
test "$(adb shell settings get global airplane_mode_on | tr -d '\r')" = 1

adb install -r "$APK"
adb install -r "$TEST_APK"
adb shell am instrument -w -r \
  com.ahmedelmadni.waqqi.test/androidx.test.runner.AndroidJUnitRunner \
  | tee "$RESULT_DIR/instrumentation.txt"

# adb exits successfully for some assertion failures; require the runner receipt,
# not just its exit code or the presence of an output file.
grep -F 'OK (3 tests)' "$RESULT_DIR/instrumentation.txt"
if grep -Eq 'FAILURES!!!|INSTRUMENTATION_FAILED|shortMsg=Process crashed' "$RESULT_DIR/instrumentation.txt"; then
  exit 1
fi
adb logcat -d -s AndroidRuntime:E | tee "$RESULT_DIR/android-runtime-log.txt"
