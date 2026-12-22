# Mağazaya çıkış

**Reklam ve satış için önce [GELIR.md](GELIR.md) dosyasındaki adımları bitir.** `npm run release:check` eksikleri söyler.

## Önce karar ver
Uygulama kimliği `com.xixcc.pervane`. **İlk yayından sonra değiştirilemez.** Değiştireceksen şimdi değiştir: `capacitor.config.ts`, `android/app/build.gradle` (`namespace`, `applicationId`), `android/app/src/main/res/values/strings.xml`, `MainActivity.java` paketi ve Xcode'da *Bundle Identifier*. "Pervane" adının iki mağazada da boş olduğunu kontrol et.

## Android
1. Google Play geliştirici hesabı aç.
2. İmza anahtarı üret ve **yedekle**:
   `keytool -genkey -v -keystore android/pervane-release.jks -alias pervane -keyalg RSA -keysize 2048 -validity 10000`
3. `android/keystore.properties.example` dosyasını `keystore.properties` adıyla kopyala, parolaları yaz. Bu dosya ve anahtar git'e girmez.
4. `npm run build && npx cap sync android && cd android && ./gradlew bundleRelease`
5. `android/app/build/outputs/bundle/release/app-release.aab` dosyasını Play Console'a yükle, önce dahili testte dene.

## iOS (Mac ve Xcode gerekir)
1. Apple Developer Program üyeliği al.
2. `npm run ios`, sonra Xcode'da *Signing & Capabilities* altında takımını seç.
3. Gerçek bir iPhone'da dene: titreşim, sessiz tuşu, gelen arama.
4. *Product > Archive*, ardından App Store Connect'e yükle ve TestFlight'ta dene.

## Formlar
- **Gizlilik adresi:** `docs/PRIVACY.md` içindeki boşlukları doldur, herkese açık bir adreste yayımla.
- **Reklam: var. Uygulama içi satın alma: var.**
- **Play veri güvenliği / App Store gizlilik etiketi:** Google AdMob nedeniyle yaklaşık konum (IP), cihaz kimlikleri ve tanılama, uygulama etkileşimi. Amaç: reklam. Google'ın AdMob için yayımladığı güncel listeyi esas al. Reklam kimliği: **kullanılmıyor**. iOS'ta takip (tracking): **yok**.
- **Hedef kitle (Play):** Dürüst yanıtla. Çocukları seçersen Aile politikası uygulanır; reklam ayarları buna göre kuruldu, ama AdMob SDK sürümünün Google'ın sertifikalı listesinde olduğunu kontrol et.
- **App Store:** *Kids* kategorisini seçme; o kategori ek ebeveyn kapısı ister, oyunda yok.
- **Yaş derecelendirme formu:** rastgele ücretli öğe **yok**, dijital satın alma **var**, reklam **var**.
- Şifreleme muafiyeti `Info.plist` içinde işaretli.

## Her yeni sürümde
`package.json`, `android/app/build.gradle` (`versionCode` +1, `versionName`) ve Xcode'da *Version* ile *Build* değerlerini artır.
