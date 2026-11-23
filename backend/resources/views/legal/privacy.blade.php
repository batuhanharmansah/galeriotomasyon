@extends('legal.layout')

@section('title', 'Gizlilik Politikası')
@section('heading', 'Gizlilik Politikası')

@section('content')
    <p>
        Bu Gizlilik Politikası, <span class="placeholder">{{ config('galeri.legal.company_name') }}</span>
        ("Şirket") tarafından sunulan {{ config('app.name', 'GaleriERP') }} web paneli ve mobil uygulamasının
        ("Hizmet") kişisel verileri nasıl topladığını, kullandığını ve koruduğunu açıklar. Ayrıntılı bilgi için
        <a href="{{ url('/kvkk') }}" style="color:var(--primary-glow)">KVKK Aydınlatma Metni</a>'ne bakınız.
    </p>

    <h2>1. Topladığımız veriler</h2>
    <ul>
        <li><strong>Hesap verileri:</strong> ad soyad, e-posta, şifre (yalnızca tek yönlü hash olarak), galeri üyelik ve yetki bilgisi.</li>
        <li><strong>İşletme verileri:</strong> galeri adına girdiğiniz araç, cari hesap, kasa/banka, masraf, çek/senet, kredi, personel ve ortak kayıtları ile yüklediğiniz belge ve fotoğraflar. Bu veriler galeriniz (veri sorumlusu) adına işlenir.</li>
        <li><strong>Kullanım ve güvenlik verileri:</strong> giriş/çıkış ve işlem kayıtları (denetim günlüğü), IP adresi, cihaz bildirim tokenı, hata raporları.</li>
    </ul>

    <h2>2. Verileri neden kullanıyoruz</h2>
    <ul>
        <li>Hizmeti sunmak, hesabınızı doğrulamak ve yetkilendirmek,</li>
        <li>Güvenliği sağlamak, kötüye kullanımı ve dolandırıcılığı önlemek,</li>
        <li>Hataları tespit edip gidermek (hata izleme),</li>
        <li>Yasal yükümlülükleri yerine getirmek.</li>
    </ul>

    <h2>3. Üçüncü taraflar ve aktarım</h2>
    <p>
        Veriler; barındırma, e-posta, push bildirim (Expo) ve hata izleme (Sentry) hizmet sağlayıcıları ile
        yalnızca hizmetin gerektirdiği ölçüde paylaşılabilir. Yurt dışına aktarım söz konusu olduğunda KVKK md. 9
        kapsamındaki şartlar sağlanır. <span class="placeholder">[Hizmet sağlayıcı listesini ve ülkeleri güncelleyin.]</span>
    </p>

    <h2>4. Saklama süresi</h2>
    <p>
        Hesap ve işletme verileri üyelik süresince saklanır. Denetim günlükleri
        {{ config('galeri.audit_log_retention_days') }} gün sonra otomatik silinir. Hesabınızı sildiğinizde kişisel
        verileriniz kalıcı olarak silinir; yasal saklama yükümlülüğü bulunan kayıtlar hariçtir.
    </p>

    <h2>5. Güvenlik</h2>
    <p>
        Şifreler hash'lenir, iletişim TLS ile şifrelenir, erişim rol/izin tabanlı kısıtlanır ve galeriler arası veri
        izolasyonu uygulanır. Hiçbir sistem %100 güvenli değildir; olası ihlallerde mevzuattaki bildirim süreleri izlenir.
    </p>

    <h2>6. Haklarınız</h2>
    <p>
        Verilerinize erişme, düzeltme, silme, dışa aktarma ve itiraz haklarınızı uygulama içinden (Daha → Hesap /
        Panel → Hesabım) veya <span class="placeholder">{{ config('galeri.legal.contact_email') }}</span> adresinden
        kullanabilirsiniz.
    </p>

    <h2>7. İletişim</h2>
    <p>
        <span class="placeholder">{{ config('galeri.legal.company_name') }}</span><br>
        <span class="placeholder">{{ config('galeri.legal.company_address') }}</span><br>
        E-posta: <span class="placeholder">{{ config('galeri.legal.contact_email') }}</span>
    </p>
@endsection
