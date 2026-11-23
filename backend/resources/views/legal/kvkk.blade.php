@extends('legal.layout')

@section('title', 'KVKK Aydınlatma Metni')
@section('heading', 'Kişisel Verilerin Korunması Kanunu (KVKK) Aydınlatma Metni')

@section('content')
    <p>
        6698 sayılı Kişisel Verilerin Korunması Kanunu ("KVKK") md. 10 uyarınca, kişisel verileriniz aşağıda
        açıklanan kapsamda işlenmektedir.
    </p>

    <h2>1. Veri sorumlusu</h2>
    <table>
        <tr><th>Unvan</th><td class="placeholder">{{ config('galeri.legal.company_name') }}</td></tr>
        <tr><th>Adres</th><td class="placeholder">{{ config('galeri.legal.company_address') }}</td></tr>
        <tr><th>MERSİS</th><td class="placeholder">{{ config('galeri.legal.mersis_no') }}</td></tr>
        <tr><th>KEP</th><td class="placeholder">{{ config('galeri.legal.kep_address') }}</td></tr>
        <tr><th>İrtibat</th><td class="placeholder">{{ config('galeri.legal.contact_email') }}</td></tr>
    </table>
    <p>
        <strong>Not:</strong> Galerinizin müşteri, personel ve ortak kayıtları bakımından veri sorumlusu galeriniz,
        Şirket ise <em>veri işleyen</em> sıfatındadır. <span class="placeholder">[Avukatla netleştirin: veri işleme sözleşmesi.]</span>
    </p>

    <h2>2. İşlenen kişisel veriler</h2>
    <table>
        <tr><th>Kategori</th><th>Örnekler</th></tr>
        <tr><td>Kimlik</td><td>Ad soyad, (personel kaydında) T.C. kimlik no</td></tr>
        <tr><td>İletişim</td><td>E-posta, telefon, adres</td></tr>
        <tr><td>Finansal</td><td>IBAN, banka adı, cari bakiye, maaş ve ödeme kayıtları</td></tr>
        <tr><td>İşlem güvenliği</td><td>IP adresi, giriş/çıkış ve işlem kayıtları, cihaz bildirim tokenı</td></tr>
        <tr><td>Araç / işlem</td><td>Plaka, şasi no, alış-satış ve belge bilgileri</td></tr>
    </table>

    <h2>3. İşleme amaçları ve hukuki sebepler</h2>
    <ul>
        <li>Sözleşmenin kurulması ve ifası (KVKK md. 5/2-c): hesap oluşturma, hizmetin sunulması.</li>
        <li>Hukuki yükümlülük (md. 5/2-ç): muhasebe/vergi mevzuatı, talep halinde yetkili mercilere bilgi.</li>
        <li>Meşru menfaat (md. 5/2-f): bilgi güvenliği, hata izleme, kötüye kullanımın önlenmesi.</li>
        <li>Açık rıza (md. 5/1): yalnızca zorunlu olmayan ve ayrıca onayınızı gerektiren işlemler için.</li>
    </ul>

    <h2>4. Aktarım</h2>
    <p>
        Kişisel veriler; hukuki yükümlülükler çerçevesinde yetkili kamu kurumlarına ve hizmetin sunumu için barındırma,
        e-posta, bildirim ve hata izleme hizmet sağlayıcılarına aktarılabilir.
        <span class="placeholder">[Yurt dışı aktarım varsa md. 9 kapsamındaki güvenceyi belirtin.]</span>
    </p>

    <h2>5. Toplama yöntemi</h2>
    <p>Veriler, uygulama/panel üzerinden sizin tarafınızdan girilerek ve kullanım sırasında otomatik olarak elde edilir.</p>

    <h2>6. KVKK md. 11 kapsamındaki haklarınız</h2>
    <ul>
        <li>Kişisel verilerinizin işlenip işlenmediğini öğrenme ve bilgi talep etme,</li>
        <li>İşlenme amacını ve amacına uygun kullanılıp kullanılmadığını öğrenme,</li>
        <li>Yurt içinde / yurt dışında aktarıldığı üçüncü kişileri bilme,</li>
        <li>Eksik veya yanlış işlenmişse düzeltilmesini isteme,</li>
        <li>KVKK md. 7 kapsamında silinmesini veya yok edilmesini isteme,</li>
        <li>İşlemlerin aktarıldığı üçüncü kişilere bildirilmesini isteme,</li>
        <li>Otomatik sistemlerle analiz sonucu aleyhinize bir sonuç çıkmasına itiraz etme,</li>
        <li>Kanuna aykırı işleme nedeniyle zarara uğramanız halinde tazminat talep etme.</li>
    </ul>
    <p>
        Kişisel verilerinizi uygulama içinden indirebilir (<em>Daha → Hesap → Verilerimi indir</em>) ve hesabınızı
        silebilirsiniz. Diğer başvurular için <span class="placeholder">{{ config('galeri.legal.contact_email') }}</span>
        adresine veya KEP üzerinden yazılı başvuru yapabilirsiniz. Başvurular en geç 30 gün içinde sonuçlandırılır.
    </p>
@endsection
