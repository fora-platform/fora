# FORA Kullanım Kılavuzu (v2.0)

FORA, İHA (drone) LiDAR nokta bulutlarından orman envanteri çıkaran, tarayıcıda çalışan ücretsiz bir araçtır.

- **Kurulum yok.** https://fora-platform.github.io/fora adresini açman yeterli.
- **Verin bilgisayarından çıkmaz.** Dosya hiçbir sunucuya gönderilmez; her şey senin tarayıcında hesaplanır.
- **LAS ve LAZ** dosyalarını açar (sürüm 1.2–1.4).

> English version: [MANUAL.md](MANUAL.md)

---

## Başlamadan önce: 3 kural

### Kural 1 — Sıra şöyle

```
Yükle  →  (gerekirse) Kes  →  Segment  →  Tür  →  Alan  →  Rapor
```

Her adım bir öncekinin sonucunu kullanır. Tür ve Alan'ın kendi aralarındaki sırası fark etmez; ikisi de Segment'ten sonra gelir. Yan paneldeki sekmeler de bu sırayla dizilidir.

### Kural 2 — Geri dönersen, sonraki adımlar silinir

| Bunu yaparsan | Bunlar silinir | Ne yapmalısın |
|---|---|---|
| Yeni dosya yüklersen | Her şey | Baştan başla |
| Kesersen ya da kesmeyi geri alırsan | Ağaçlar, Metrik tablosu, Alan sonuçları | Segment sekmesinde ağaçları yeniden bul |
| Zemini değiştirirsen (Otomatik ↔ Harici DTM) | Ağaçlar, Metrik tablosu, Alan sonuçları | Segment sekmesinde ağaçları yeniden bul |
| Ağaçları yeniden bulursan | DBH₁, biyokütle, karbon, Alan sonuçları | Türü yeniden uygula, Alan'ı yeniden hesapla |

> Elle girdiğin **H₂ / CD₂ / DBH₂ saha ölçümleri korunur**: ağaçlar yeniden bulununca her biri, eski taç merkezine en yakın yeni ağaca taşınır (1.5 m içinde; taç çapının yarısı daha büyükse o kadar). Üst çubuğun altındaki durum satırı kaç ölçümün taşındığını ve kaçının yakınında yeni ağaç bulunamadığını yazar; bulunamayanlar kaybolur, onları kontrol et. Kesince ya da kesmeyi geri alınca da ölçümler korunur ve bir sonraki ağaç bulmada taşınır; yalnız, kesilen alanın dışında kalan ağaçların ölçümleri kaybolur.

### Kural 3 — Koordinatlar metre olmalı

FORA mesafeyi, taç çapını ve alanı dosyanın kendi biriminde ölçer. Dosya **metre birimli, projeksiyonlu bir koordinat sisteminde** olmalı (örneğin TUREF / TM ya da UTM). X/Y değerleri derece cinsinden enlem/boylamsa ya da birim feet ise FORA yüklerken uyarır (bkz. bölüm 1); dosyayı önce dönüştür, örneğin CloudCompare, PDAL ya da LAStools ile.

### Ve unutma: FORA hiçbir şey kaydetmez

Sayfayı kapatırsan ya da yenilersen bütün sonuçlar kaybolur. İşin bitince **CSV** ve **PDF** al.

---

## 5 dakikada ilk sonuç

1. Açılış sayfasında **Dosya seç**'e bas ve dosyanı seç (ya da dosyayı sayfaya bırak).
2. **Segment** sekmesine geç, **Ağaçları bul**'a bas. FORA ağaçları bulur ve kendiliğinden **Metrik** sekmesini açar.
3. Metrik sekmesinin en üstünden **türü seç**, **Uygula**'ya bas. DBH₁ sütunu dolar.
4. **Alan** sekmesine geç, **Hesapla**'ya bas.
5. **Metrik** sekmesine dön, **PDF rapor**'a bas. Envanter raporun iner.

Aşağıda her adım aynı sırayla, ayrıntılı anlatılıyor.

---

## Ekranı tanı

Program, açılış sayfasıyla aynı renkleri ve yazı tipini kullanır. Seçtiğin dil ve tema tarayıcında hatırlanır; ilk açılışta tarayıcın Türkçeyse arayüz Türkçe, değilse İngilizce gelir.

**Üst çubukta:** **2D / 3D** düğmesi, **Renk** menüsü (renk modu), **Kılavuz** (bu belgeyi açar), **Açık tema / Koyu tema**, **EN / TR**, **Kesmeyi geri al** (sadece kesince görünür) ve **Yeni dosya** (başka dosya açar).

**Hemen altındaki durum satırında:** dosyanın adı, nokta sayısı, bulunan ağaç sayısı ve FORA'nın son mesajı. Uyarılar sarı yazılır.

**Yan paneldeki sekmeler:** **Araç · Kes · Segment · Metrik · Tür · Alan · İstatistik · Kesit**

Sekmeler iş akışının sırasıyla dizilidir: üst satır soldan sağa, sonra alt satır. Her adımın asıl düğmesi sarıdır (**Ağaçları bul**, **Uygula**, **Hesapla**); dışa aktarma düğmeleri çerçevelidir.

---

## 1. Dosyayı yükle

- FORA **açılış sayfasıyla** açılır. Dosyanı sayfanın herhangi bir yerine bırak ya da **Dosya seç**'e bas. Sayfadaki 3D sahne, döndürüp yakınlaştırabileceğin ve tıklayabileceğin gerçek bir İHA-LiDAR alanıdır; yalnızca tanıtım içindir, kendi dosyanı etkilemez.
- **Kendi dosyan yok mu?** **Örnek veriyle dene**'ye bas. FORA, Çekya'dan bir sarıçam alanını (FOR-instance, Puliti ve ark. 2023, CC BY 4.0; 1 milyon nokta, 7 MB) indirip açar. Bu sık meşcere için Segment sekmesindeki arama yarıçapı 1.5 m'ye ayarlanır. Ağaçları bulunca, etiketli ağaçların arazide ölçülmüş çapı, FORA'nın onlarla eşleştirdiği ağaçların DBH₂ sütununda görünür. Tür sekmesinde çap modeli olarak Fin sarıçam modeli (Kalliovirta & Tokola 2005, KT-9.1.1, yalnız boydan) seçili gelir: bu meşcerede arazi çaplarına en yakın model odur (14 ağaçta ortalama fark yaklaşık 2 cm). Önerilen Avrupa modeli (VAL) ve FORA'nın Türkiye modeli burada arazi ölçümünden belirgin biçimde yüksek değer (DBH₁) verir; farkı İstatistik sekmesi gösterir.
- **LAS** ya da **LAZ** seçebilirsin. LAZ, sıkıştırılmış LAS'tır ve FORA onu kendisi açar. Ekranda "LAZ açılıyor..." yazar; büyük dosyalarda birkaç saniye sürebilir.
- Yükleyince FORA zemini bulur ve her noktanın **zeminden yüksekliğini** hesaplar. Buna normalizasyon denir.
- **5 milyondan fazla nokta varsa** FORA dosyayı düzenli aralıklarla seyreltir (her k'ıncı noktayı alır) ve **bütün hesapları bu seyreltilmiş bulutla yapar**. Araç → LAS dosyası bölümünde "gösterilen / toplam" olarak görürsün. Tam yoğunlukta çalışmak istiyorsan dosyayı önceden küçük parçalara böl (örneğin LAStools ya da PDAL ile).

**Araç → LAS dosyası** bölümü dosyanın künyesini gösterir:
- sürüm (LAS ya da LAZ)
- nokta sayısı ve nokta yoğunluğu
- kapsam ve alan (sınır kutusu)
- rakım aralığı
- zeminden yükseklik (0 ile en yüksek nokta arası)
- RGB var mı yok mu
- sınıf dağılımı

- **koordinat sistemi**: dosyadan okunan EPSG kodu ve adı (LAS 1.0–1.4'teki GeoKey kaydı ya da LAS 1.4'teki WKT kaydı)

Bu bölüm her zaman dosyanın tamamını anlatır. Kestiysen kesilen alanın bilgisi **Kes** sekmesindedir.

**Dosya koordinat sistemini yazmıyorsa** panelde "dosyada yok" yazar ve Türkiye ile Avrupa için sık kullanılan sistemlerden bir liste (TUREF / TM, WGS 84 / UTM, ED50 / UTM, ETRS89 / UTM) ya da herhangi bir EPSG kodu için bir kutu çıkar. Seçimin PDF rapora yazılır; hiçbir koordinatı ya da hesabı değiştirmez.

**Yüklerken çıkabilecek sarı uyarılar:**
- *Koordinatlar enlem/boylam (derece) görünüyor.* Fotogrametri çıktılarında sık görülür: bulut 3D'de ince dikey bir çizgi gibi görünür, kapsam 0 × 0 m yazar. Dosyayı metre birimli, projeksiyonlu bir sisteme dönüştürüp yeniden yükle.
- *Yatay birim feet.* FORA metre varsayar; boy, taç ve alan değerleri yanlış olur.

**LAZ açılmazsa** açılış sayfasında LAS'a dönüştürme yolları çıkar: CloudCompare, R, LAStools, PDAL.

---

## 2. Zemin modeli (isteğe bağlı)

- **Otomatik (grid min-Z):** Varsayılan budur. Her hücredeki en alçak nokta zemin sayılır.
- **Harici DTM:** Alt tabakası yoğun alanlarda zemini daha iyi verir. Desteklenen biçimler: GeoTIFF (.tif), ESRI ASCII (.asc / .txt), XYZ / CSV.

Zemini LAS'ı yüklemeden önce açılış sayfasında (bırakma alanının altındaki **Gelişmiş: zemin modeli** satırını aç) ya da sonradan **Araç → Yer (DTM)** bölümünde seçebilirsin: **Harici DTM**'i seç ve dosyanı göster. Seçim **yüklü dosyaya hemen uygulanır**. Daha önce ağaçları bulduysan ağaçlar, Metrik tablosu ve Alan sonuçları silinir: Segment sekmesinde ağaçları yeniden bul (saha ölçümlerin taşınır, bkz. Kural 2).

DTM'in yüksekliği LAS'la 50 m'den fazla uyuşmazsa FORA DTM'i kullanmaz, otomatik moda geçer ve seni uyarır.

---

## 3. Bak: 2D, 3D ve renkler

- Dosya yüklenince **3D** görünüm açılır; ekran kartı çizdiği için büyük dosyalarda da hafif çalışır.
- **2D** üstten harita ve yan görünümdür. Izgara yazıları dosyanın gerçek doğu/kuzey koordinatlarıdır; fareyi gezdirince haritanın sağ üst köşesinde imlecin koordinatı görünür. **Kes** ya da **Kesit** sekmesini açınca görünüm kendiliğinden 2D'ye geçer, çünkü kesme ve kesit haritada çizilir. Kestikten sonra ya da sekmeden çıkınca yine 3D'ye döner; kesilen alan 3D'de hemen görünür. Sekme açıkken görünümü kendin değiştirirsen senin seçimin kalır.
- **3D** kullanımı:
  - **Sol tık + sürükle:** döndürür.
  - **Sağ tık, orta tuş (tekerlek basılı) veya Shift + sürükle:** görünümü kaydırır.
  - **Tekerlek:** imlecin olduğu yere yakınlaşır.
  - **Dokunmatik ekran:** tek parmak döndürür, iki parmak kaydırır ve yakınlaştırır.
  - Sağ üstteki düğmeler: **Sıfırla** (başlangıç görünümü), **Üstten** (yukarıdan, kuzey yukarıda), **Kaydır** (açıkken sol tık da kaydırır; orta tuşu olmayan dokunmatik yüzeyler için), **Eksenler** (koordinat ızgarası, doğu/kuzey ve yükseklik ekseni, kuzey oku) ve dikey eksen düğmesi (**Zeminden** / **Rakım**). Açık olan düğme dolu görünür.
- **Dikey eksen** (3D ve 2D yan görünüm; ayrıca Araç → Görüntü): **Zeminden yükseklik** varsayılandır; arazi düzleştirilir, ağaç boyları eksenden okunur. **Rakım** dosyadaki gerçek yüksekliği gösterir. Zemin yüksekliği bilinmeyen noktalar (harici DTM'in dışında kalanlar) zeminden yükseklik görünümünde gösterilmez.
- **Renk modları:**
  - Yükseklik
  - Normalize (zeminden yükseklik)
  - RGB (dosyada varsa)
  - Yoğunluk (intensity, yansıma şiddeti; renk ölçeği dosyanın kendi değerlerinin %2'lik ile %98'lik dilimleri arasında uzanır, böylece 8 bit ve 16 bit sensörlerin ikisinde de ayrıntı görünür; açıklama kutusu değerleri gösterir)
  - Sınıf (ASPRS)
  - **Vejetasyon katmanı**
  - Segment (ağaçlar bulunduktan sonra görünür)

**Vejetasyon katmanı** noktaları zeminden yüksekliğe göre 4 gruba ayırır:

| Katman | Varsayılan aralık |
|---|---|
| Zemin / diğer | 0.5 m altı |
| Düşük | 0.5 – 2 m |
| Orta | 2 – 5 m |
| Yüksek | 5 m üstü |

Bu modu seçince Araç sekmesinde eşik kutuları ve her katmanın yüzdesi çıkar. Eşikleri alanına göre değiştirebilirsin. Bu mod dosyadaki sınıf alanını kullanmaz, sadece yüksekliğe bakar.

**Araç → Görüntü** bölümünde iki ayar var:
- **Nokta boyutu:** noktaların ekrandaki büyüklüğü.
- **Gösterilen nokta:** noktaların yüzde kaçının ekrana çizileceği. **Sadece görüntüyü hızlandırır, hesapları etkilemez.**

---

## 4. Kes: alan büyükse

Kesmek hem işlemi hızlandırır hem de sadece ilgilendiğin meşcereye odaklanmanı sağlar. Kestikten sonraki bütün hesaplar kesilen alanda yapılır.

1. **Kes** sekmesini aç (görünüm 2D'ye geçer; kestikten sonra ya da sekmeden çıkınca 3D'ye döner; 3D'de kesilmez).
2. **Daire** ya da **Kare** seç.
3. **Yarıçap R (m)** değerini gir. Dairede yarıçaptır; karede kenarın yarısıdır (R = 15 → 30 × 30 m kare).
4. Haritada merkeze tıkla. Panel merkezin doğu/kuzey koordinatını yazar; yerini beğenmediysen yeniden tıkla. Kesme merkezi yalnız Kes sekmesi açıkken konur, kesme çizgisi de yalnız bu sekmede görünür.
5. **Seçili alanı kes**'e bas. Panel kesilen alanı özetler: biçimi, alanı, nokta sayısı, rakım aralığı ve zeminden yükseklik. Durum satırı kesmenin yapıldığını, ağaçlar bulunmuşsa silindiklerini ve saha ölçümlerine ne olacağını yazar.

Geri almak için üst çubuktaki ya da Kes sekmesindeki **Kesmeyi geri al**'a bas. Kural 2'yi unutma: kesmek de geri almak da ağaçları, Metrik tablosunu ve Alan sonuçlarını siler.

Kestiğin dairenin ya da karenin gerçek alanı, Alan sekmesindeki ağaç yoğunluğu (N/ha) hesabında kullanılır.

---

## 5. Ağaçları bul (Segment)

| Ayar | Varsayılan | Ne işe yarar |
|---|---|---|
| **Hücre boyutu** | 0.5 m | Tepe modelinin (CHM) çözünürlüğü. Küçüldükçe ayrıntı artar ama işlem yavaşlar. |
| **En az boy** | 2 m | Bu boydan kısa tepeler ağaç sayılmaz. |
| **Arama yarıçapı** | 3 m | Tepe ararken kullanılan pencerenin yarıçapı (Sabit modda). |
| **Pencere modu** | Sabit | **Sabit:** her yerde aynı yarıçap. **VWS:** pencere ağaç boyuyla büyür (Popescu & Wynne 2004). |
| **Taç projeksiyonu** | Sınır kutusu | Taç çapının nasıl ölçüleceği: Sınır kutusu (eski sürümlerle uyumlu), Dışbükey zarf, İçbükey zarf. CSV'de hepsi listelenir. |

VWS'nin hazır ayarları: **Pine** (iğne yapraklı), **Deciduous** (geniş yapraklı), **Combined** (karışık), **Linear** (boreal) ve **Özel**. Özel seçeneğinde kendi katsayılarını doğrusal ya da karesel olarak girersin.

**Ağaçları bul**'a bas. Metrik sekmesi açılır, durum satırında "ölçülen ağaç / bulunan segment" sayısı görünür. Bir segmentin ağaç olarak ölçülebilmesi için en az 5 noktası olmalıdır.

> **Hangi pencere modu?** Boyları birbirine yakın, düzgün meşcerelerde **Sabit** iyi çalışır. Boyları çok farklıysa **VWS** dene.

---

## 6. Ağaç tablosu (Metrik)

| Sütun | Ne demek | Kim doldurur |
|---|---|---|
| **#** | Ağaç numarası | FORA |
| **H** | Boy (m) | FORA |
| **CD** | Taç çapı (m) | FORA |
| **DBH₁** | Modelden çap tahmini (cm). Tür uygulanınca dolar. | FORA |
| **DBH₂** | Sahada ölçtüğün çap (cm) | **Sen** (isteğe bağlı) |
| **H₂** | Sahada ölçtüğün boy (m) | **Sen** (isteğe bağlı) |
| **CD₂** | Sahada ölçtüğün taç çapı (m) | **Sen** (isteğe bağlı) |
| **N** | Ağacın nokta sayısı | FORA |

Özetle: **H, CD, DBH₁ = FORA'nın tahmini. H₂, CD₂, DBH₂ = senin ölçümün.** Ölçüm girmek zorunlu değil; sadece doğrulama yapmak istiyorsan girersin (bkz. bölüm 10). Tablonun başlığı da aynı ayrımı gösterir: soldaki grup **FORA'nın tahmini**, sağdaki grup **Saha ölçümü (isteğe bağlı)**; birimler başlıkta yazar.

- Başlıkların üzerine fareyle gelirsen açıklama çıkar.
- Bir satıra tıklarsan o ağaç seçilir: haritada öne çıkar (öteki ağaçlar soluk kalır) ve tablonun üstünde taç merkezinin X, Y koordinatı yazar. Aynı satıra yeniden tıklarsan seçim kalkar.
- Metrik sekmesi açıkken **2D haritada bir taca tıklarsan** o ağaç seçilir ve tablodaki satırı görünür. Taç olmayan bir yere tıklarsan seçim kalkar.
- Tablo **sayfa başına 200 ağaç** gösterir; sayfalar arasında üstteki **« ‹ › »** düğmeleriyle geçersin. Haritada seçtiğin ağaç başka sayfadaysa tablo o sayfayı açar. CSV'de bütün ağaçlar vardır.
- Ekrandaki tabloda X, Y sütunu yoktur; bütün ağaçların taç merkezi koordinatları (dosyanın koordinat sistemi) CSV'dedir.
- Ağaçları yeniden bulursan elle girdiğin H₂ / CD₂ / DBH₂ değerleri aynı yerdeki yeni ağaca taşınır (bkz. Kural 2).
- DBH₁ hücresinde **"–"** görürsen o ağacın boyu, seçilen türün modelinin geçerli aralığının dışındadır (örneğin Kızılçam-Sahil'de yaklaşık 23.8 m üstü). Tablonun üstündeki sarı not kaç ağacın böyle olduğunu söyler.

---

## 7. Tür → çap (DBH) ve biyokütle

Tür ve modeller tek yerden, **Tür** sekmesinden seçilir. Metrik sekmesinin üstünde yalnızca uygulanan tür ve modeller yazar; **Değiştir →** seni Tür sekmesine götürür.

1. Türü seç (7 tür).
2. **Çap (DBH) modelini** ve **biyokütle modelini** kontrol et ya da değiştir.
3. **Uygula**'ya bas. Yeşil **✓ Uygulandı** kutusu kaç ağacın DBH₁'inin ve biyokütlesinin hesaplandığını söyler; **Ağaç tablosunda gör →** Metrik sekmesindeki tabloyu açar. Seçimi değiştirip Uygula'ya basmazsan "Seçim değişti" uyarısı çıkar.

Her iki listede modeller nereden geldiklerine göre gruplu: **Avrupa–Akdeniz**, **Türkiye**, **Dünya**. *(önerilen)* yazan model, sen başkasını seçmedikçe kullanılır.

### Çap (DBH) modeli

FORA çapı LiDAR boyundan ve tacından tahmin eder. Önerilen model, varsa Avrupa–Akdeniz modelidir; yoksa Dünya modeli (Jucker vd. 2017, Palearktik bölge; türün ana yayılışının biyomuna ve iğne/geniş yapraklıya göre). FORA'nın v1'den beri kullandığı Türkiye modelleri **Türkiye** grubunda. Saçlı meşede önerilen model Türkiye grubundan gelir.

| Tür | Önerilen | Türkiye grubunda (FORA'nın eski modeli) |
|---|---|---|
| Sarıçam | VAL — Valbuena Rabadán vd. 2016 (İspanya, LiDAR) | Gencal 2025 |
| Uludağ göknarı | JUC-S4-21 — Jucker 2017 (ılıman karışık, iğne yapraklı) | Gencal 2025 |
| Kızılçam | JUC-S4-24 — Jucker 2017 (Akdeniz dahil seyrek ormanlar, iğne yapraklı) | Özçelik 2014 — sahil / iç / Göller |
| Karaçam | BAL-D3 — Balenović vd. 2015 (Hırvatistan) | Özçelik 2014 |
| Doğu kayını | JUC-S4-20 — Jucker 2017 (ılıman karışık, geniş yapraklı) | Ercanlı 2015 (meşcere üst çapını ister) |
| Fıstıkçamı | JUC-S4-24 — Jucker 2017 | Carus & Akguş 2018, model m13 **[BETA]** |
| Saçlı meşe | GEN19-QCE-DH — Gencal 2019 yüksek lisans tezi verisinden boydan çap (Bursa; FORA için uyduruldu) | tezdeki boy ve tepe çapı modelleri; Sönmez & Gencal 2023 |

- Her model, uydurulduğu **taç ölçüsünü** alır: Jucker ve Balenović ortalama taç çapını (sınır kutusu), Kalliovirta & Tokola en büyük taç çapını, Valbuena taç alanına eşit dairenin çapını. FORA'nın kendi modelleri Araç sekmesinde seçtiğin taç yöntemini kullanmaya devam eder.
- Kutuda girdiler, veri aralığı ve doğrulama durumu yazar. **Ayrıntı**'yı açınca FORA'nın hesapladığı formül katsayılarıyla birlikte yazar (her model için; ne hesaplanıyorsa o), altında değişkenlerin anlamı, kaynak ve bölge var. Biyokütle modellerinde de aynı. Kızılçamın üç bölge modeli artık ayrı tür değil, Türkiye grubunda üç çap modeli.
- Modelin veri aralığı dışındaki ağaçlar çap alır ama işaretlenir; Metrik sekmesindeki satır kaç ağaç olduğunu söyler. **Çap modelleri arası** satırı, türe uyan bütün çap modelleriyle ortalama DBH'nin ne kadar değiştiğini gösterir.
- **Veri aralıkları:** Fıstıkçamı modeli (m13) boyu 4.3–14.5 m, Kayın modeli 2.5–30 m olan ağaçlar için geliştirildi; dışındaki ağaçlar işaretlenir. Fıstıkçamı modeli 2.8 m'den kısa ağaçlara çap vermez.
- **Kayın, Ercanlı 2015:** Bu model meşcerenin üst boyunu ve üst çapını ister (hektardaki en uzun 100 ağacın ortalama boyu ve çapı). Modeli seçince Tür sekmesinde iki kutu çıkar. **Üst çapı** sen girersin: üst boydaki ağaçların, yani hektardaki en uzun 100 ağacın sahada ölçülen ortalama çapı (en kalın 100 ağacın değil); girmezsen bu model çap vermez. **Üst boy** boş kalırsa tespit edilen ağaçlardan hesaplanır (hektarda en uzun 100 ağaç; alan, Alan sekmesinde hesaplandıysa oradan, yoksa noktaların sınır kutusundan). Kullanılan değerler CSV'ye yazılır.
- **BETA:** Fıstıkçamı modeli Tarsus dışında doğrulanmadı; dikkatli kullan.
- İtalya'dan gelen eski saçlı meşe modeli (Cimini & Salvati 2011) v2.0'da listeden çıktı: FORA'nın sabit meşcere değerleriyle kullanılabilir sonuç vermiyordu (bkz. [ALLOMETRIC_MODELS.md](../ALLOMETRIC_MODELS.md)).
- **Ağaçları yeniden bulursan (Segment) Uygula'ya yeniden bas.**

### Biyokütle modeli

Artık her türün biyokütlesi var. FORA'nın model kütüphanesinde 135 toprak üstü ve 45 kök modeli bulunuyor; hepsinin listesi [BIOMASS_MODELS.md](../BIOMASS_MODELS.md) dosyasında.

- Önerilen model Avrupa–Akdeniz grubunun ilk modeli; Türkiye ve Dünya modelleri aynı listeden seçilir.
- Kutuda girdiler (DBH, boy ya da taç çapı), modelin veri aralığı, katsayıların nasıl kontrol edildiği (*Doğrulandı*, *Web okuması*, *İkincil kaynak*, *Site kaydı*) ve kök modeli yazar. Turuncu yazı "notu oku" demektir.
- Modelin veri aralığı dışındaki ağaçlar da biyokütle alır (dışkestirim); Metrik sekmesindeki satır kaç ağaç olduğunu söyler.
- Kızılçamda Türkiye modeli (Sönmez vd. 2016) seçiliyse CSV'de gövde, dal, kabuk ve ibre biyokütlesi de bulunur. v2.0'dan beri toplam biyokütle 1.068 ile çarpılıyor: logaritmik ölçekte uydurulmuş bir model için standart düzeltme bu (makale düzeltme vermiyor).

---

## 8. Karbon

Bir tür uyguladıktan sonra **Tür** sekmesinde **"Karbon tahmini (IPCC)"** paneli çıkar. Panelde şunlar var:

- biyokütlesi olan ağaç sayısı (X / Y)
- yer üstü biyokütle (AGB) ve yer altı biyokütle (BGB)
- karbon stoku ve CO₂ eşdeğeri
- Alan hesaplandıysa hektar başına değerler
- **model aralığı:** türe uyan bütün modellerin verdiği meşcere yer üstü biyokütlesi ve karbon stoku (fareyi üstüne getirince her modelin değeri görünür)

**Yöntem:**

```
Yer altı (BGB) = kök modeli ya da Yer üstü (AGB) × R
Karbon (C)     = (AGB + BGB) × CF
CO₂e           = C × 44/12
```

- **İki kutuyu boş bırakırsan** değerler otomatik gelir (IPCC 2006, Cilt 4, ılıman ormanlar):
  - **Kök:** Türün kök modeli varsa o kullanılır (panel adını yazar). Yoksa Tablo 4.4'teki R; bu oran meşcerenin hektar başına yer üstü biyokütlesine göre değişir. Alan hesaplanmadıysa orta sınıf kullanılır (iğne yapraklı 0.29, geniş yapraklı 0.23, meşe 0.30).
  - **CF:** iğne yapraklıda 0.51, geniş yapraklıda 0.48 (Tablo 4.3).
- **Değer yazarsan** otomatik değerin yerine o kullanılır. Yazdığın R bütün ağaçlara uygulanır, kök modelleri de devre dışı kalır. **Otomatiğe dön** iki kutuyu da boşaltır.
- DBH modelinin boy aralığı dışındaki ağaçların biyokütlesi yoktur ve toplama girmez. Bu yüzden gerçek stok gösterilenden yüksek olabilir. Panel kaç ağacın dışarıda kaldığını söyler.

> **Önemli:** Bu değerler **tahmindir (IPCC yöntemi) ve saha ölçümüyle doğrulanmamıştır.** Karbon kredisi gibi resmi kullanımlar için saha örneklemesi gerekir.

---

## 9. Alan metrikleri

**Alan** sekmesinde **Hesapla**'ya bas. Sonuçlar iki gruba ayrılır:

**Noktalardan gelenler (ağaçlardan bağımsız):**
- yükseklik persentilleri (H5–H99)
- ortalama ve maksimum boy, standart sapma, CV, çarpıklık, basıklık, IQR
- yoğunluk oranları (D1–D9)
- kapalılık (CC₁.₃)

**ITC (ağaç sayısı, en büyük / en küçük / ortalama boy, N/ha):** Bunlar için ağaçların bulunmuş olması gerekir. Bulunmadıysa bu bölümde "Segmentasyon yapılmadı" yazar.

Ağaçları yeniden bulunca Alan sonuçları silinir; tekrar **Hesapla**'ya bas.

Alan değeri şöyle belirlenir: Kestiysen kesilen dairenin ya da karenin gerçek alanı kullanılır. Kesmediysen dosyanın sınır kutusu (bbox) kullanılır.

---

## 10. İstatistik: doğrulama (isteğe bağlı)

FORA'nın tahminlerinin ne kadar doğru olduğunu kendi saha ölçümlerinle karşılaştırırsın.

1. Metrik tablosunda, sahada ölçtüğün ağaçların satırlarına **H₂, CD₂, DBH₂** değerlerini gir. **En az 3 ağaç** gerekir.
2. **İstatistik** sekmesine geç. H, CD ve DBH için ayrı ayrı şunları görürsün: **RMSE, Bias, R², eşli t-testi (t, p).**

- DBH karşılaştırması için önce türün uygulanmış olması gerekir.
- Bir karşılaştırma yapılamıyorsa sekme nedenini yazar: ölçüm sayısı 3'ten azdır, ya da ölçtüğün ağaçlarda DBH₁ yoktur (tür uygulanmamıştır ya da ağaçlar modelin aralığı dışındadır).
- Ağaçları yeniden bulursan girdiğin ölçümler aynı yerdeki yeni ağaca taşınır, ama ağaç numaraları değişebilir. Saha ağaçlarını FORA ağaçlarıyla eşleştirirken numaraya değil **konuma** bak: Metrik sekmesi açıkken haritada ağacın tacına tıkla, tablodaki satırı seçilir; koordinatı tablonun üstünde ve CSV'de yazar.

---

## 11. Kesit

1. **Kesit** sekmesini aç (görünüm 2D'ye geçer, sekmeden çıkınca 3D'ye döner).
2. **Kesit çiz**'e bas.
3. Haritada çizginin iki ucuna tıkla.

Bu çizgi boyunca dikey bir kesit altta çizilir; 1.3 m referans çizgisi de dahildir. Silmek için **Kesiti sil**'e bas.

---

## 12. Dışa aktar

| Ne | Nereden | İçinde |
|---|---|---|
| **Ağaç CSV** | Metrik → CSV indir | Bütün ağaçlar: boy, taç ölçüleri (3 yöntem), koordinatlar, DBH, senin ölçümlerin, tür, biyokütle. En sonda karbon sütunları. Altta, hesapladıysan alan metrikleri ve karbon yöntemi bölümü. |
| **Alan CSV** | Alan → Alan CSV indir | Alan metrikleri |
| **PDF rapor** | Metrik → PDF rapor | Özet, istatistikler, boy histogramı, kullanılan parametreler; koordinat sistemi de (dosyadan, senin seçtiğin ya da "dosyada yok"). Alan hesaplandıysa alan ve yoğunluk; biyokütle hesaplandıysa karbon sayfası. Çap ve biyokütle modeli, kaynakları ve karbon yöntemi yazılır. |
| **Görüntü** | Araç → Görüntüyü kaydet | 2D'deysen harita (fora_map.png), 3D'deysen 3D görüntü (fora_3d.png) |

**Türkçe Excel:** Türkçe (ve çoğu Avrupa) bölge ayarlı Excel, alanlar arasında `;` ve ondalık işareti olarak virgül bekler; standart CSV bu yüzden tek sütunda açılır. **CSV indir** düğmesinin yanındaki (ya da **Alan CSV indir**'in altındaki) **Türkçe Excel** kutusunu işaretlersen iki CSV de bu biçimde yazılır. Ayar tarayıcında hatırlanır.

PDF rapor İngilizcedir. Türkçe harfler rapora sade halleriyle yazılır: ı → i, ş → s, ğ → g.

---

## Sık sorulanlar

**DBH₁ boş.**
Tür uygulanmamıştır. Metrik sekmesinin üstünden türü seçip Uygula'ya bas.

**DBH₁'de "–" var.**
O ağacın boyu, seçilen türün modelinin geçerli aralığının dışında. Bu bir hata değil; model o boy için tanımlı değil.

**Karbon paneli görünmüyor.**
Önce bir tür uygula. Panel yine çıkmıyorsa bütün ağaçlar DBH modelinin boy aralığı dışında kalmış olabilir.

**İstatistik sekmesi boş.**
En az 3 ağaca saha ölçümü girmen gerekiyor. DBH için ayrıca türün uygulanmış olması gerekir. Sekme, her ölçü için neyin eksik olduğunu yazar.

**Alan sekmesinde ITC kısmında "Segmentasyon yapılmadı" yazıyor.**
Önce Segment sekmesinde ağaçları bul, sonra Alan'da yeniden Hesapla'ya bas.

**LAS dosyası bölümünde nokta sayısı "X / Y" görünüyor.**
Dosyan 5 milyon noktadan büyük, bu yüzden FORA onu seyreltti (bkz. bölüm 1).

**LAZ açılmıyor.**
Sayfayı yenileyip tekrar dene; ilk LAZ açılışında küçük bir bileşen indirilir ve bunun için internet gerekir. Yine olmazsa açılış sayfasında gösterilen yollardan biriyle dosyayı LAS'a dönüştür.

**CSV'yi Excel'de açınca sayılar bozuk ya da hepsi tek sütunda görünüyor.**
Türkçe Excel ondalık ayırıcı olarak virgül bekler. **CSV indir** düğmesinin yanındaki **Türkçe Excel** kutusunu işaretleyip yeniden indir (bkz. bölüm 12). Standart CSV'yi açmak istersen Excel'de **Veri → Metinden/CSV'den** ile içe aktar ve ondalık ayırıcı olarak **nokta** seç.

**Bulut 3D'de ince dikey bir çizgi gibi görünüyor ya da kapsam 0 × 0 m yazıyor.**
X/Y koordinatları derece cinsinden enlem/boylam (bkz. bölüm 1). Dosyayı metre birimli, projeksiyonlu bir sisteme dönüştür; örneğin UTM ya da TUREF / TM.

**Verilerim nereye gidiyor?**
Hiçbir yere. Her şey senin tarayıcında hesaplanır.

**FORA'nın sonuçları doğrulanmış mı?**
FORA'nın tahminleri yayımlanmış modellere dayanır, ama senin alanın için doğrulanmış değildir. Kendi saha ölçümlerinle İstatistik sekmesinde kontrol edebilirsin. Karbon ve biyokütle tahminleri saha ölçümüyle doğrulanmamıştır.

---

## Atıf

FORA'yı bir çalışmada kullanırsan lütfen atıf ver:

- **Makale:** SoftwareX — https://doi.org/10.1016/j.softx.2026.102927
- **Yazılım (her zaman en son sürüm):** Zenodo — https://doi.org/10.5281/zenodo.19546162

Açılış sayfasının **Bilimsel dayanak** bölümü BibTeX metnini verir.

FORA açık kaynaktır (MIT lisansı): https://github.com/fora-platform/fora
