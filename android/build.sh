#!/bin/sh
# Builds noahs-toy-box.apk from dist/ (run `npm run build` first). No Gradle.
# Ubuntu packages: aapt apksigner zipalign dalvik-exchange android-sdk-platform-23 default-jdk
set -e
cd "$(dirname "$0")"
JAR=/usr/lib/android-sdk/platforms/android-23/android.jar
if [ ! -f family.keystore ]; then
  echo "No family.keystore: creating a new one. It cannot update an app signed with another key."
  keytool -genkeypair -keystore family.keystore -storepass android -keypass android -alias vroom \
    -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Toy Box"
fi
rm -rf out && mkdir -p out/classes
javac --release 8 -cp "$JAR" -d out/classes java/ro/family/kidrails/*.java
dalvik-exchange --dex --min-sdk-version=26 --output=out/classes.dex out/classes
aapt package -f -M AndroidManifest.xml -S res -A ../dist -I "$JAR" -F out/unsigned.apk
(cd out && zip -qj unsigned.apk classes.dex)
zipalign -f 4 out/unsigned.apk out/aligned.apk
apksigner sign --ks family.keystore --ks-pass pass:android --out ../noahs-toy-box.apk out/aligned.apk
rm -rf out
