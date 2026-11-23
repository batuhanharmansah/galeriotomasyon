@extends('legal.layout')

@section('title', 'Kullanım Koşulları')
@section('heading', 'Kullanım Koşulları')

@section('content')
    <p>
        Bu Kullanım Koşulları, {{ config('app.name', 'GaleriERP') }} hizmetini ("Hizmet") kullanımınızı düzenler.
        Hizmete giriş yaparak koşulları kabul etmiş sayılırsınız.
    </p>

    <h2>1. Taraflar ve hizmet</h2>
    <p>
        Hizmet, <span class="placeholder">{{ config('galeri.legal.company_name') }}</span> tarafından araç galerilerine
        stok, cari, kasa ve muhasebe takibi amacıyla bulut tabanlı olarak sunulur.
    </p>

    <h2>2. Hesap ve güvenlik</h2>
    <ul>
        <li>Hesap bilgilerinizin gizliliğinden ve hesabınızla yapılan işlemlerden siz sorumlusunuz.</li>
        <li>Şifrenizi paylaşmayınız; yetkisiz kullanımı derhal bildiriniz.</li>
        <li>Galeri sahibi, ekip üyelerinin yetkilerini yönetmekten sorumludur.</li>
    </ul>

    <h2>3. Kabul edilebilir kullanım</h2>
    <p>
        Hizmeti hukuka aykırı amaçlarla kullanamaz, sisteme zarar verecek işlem yapamaz, başka galerilerin verilerine
        erişmeye çalışamaz ve yüklenen dosyalarla zararlı içerik paylaşamazsınız.
    </p>

    <h2>4. Veriler</h2>
    <p>
        Galerinize ait verilerin mülkiyeti size aittir. Verilerin doğruluğu ve hukuka uygunluğundan siz sorumlusunuz.
        Kişisel verilerin işlenmesi <a href="{{ url('/kvkk') }}" style="color:var(--primary-glow)">KVKK Aydınlatma Metni</a>
        ve <a href="{{ url('/gizlilik') }}" style="color:var(--primary-glow)">Gizlilik Politikası</a> kapsamındadır.
    </p>

    <h2>5. Ücretlendirme</h2>
    <p>
        <span class="placeholder">[Abonelik, deneme süresi, kurulum ücreti, fatura ve iade koşullarını avukat/finans ile belirleyin.
        Ödeme entegrasyonu henüz aktif değildir.]</span>
    </p>

    <h2>6. Hizmet seviyesi ve sorumluluk</h2>
    <p>
        Hizmet "olduğu gibi" sunulur; kesintisiz veya hatasız olacağı garanti edilmez. Mevzuatın izin verdiği ölçüde
        dolaylı zararlardan sorumluluk kabul edilmez. <span class="placeholder">[Sorumluluk sınırını avukatla netleştirin.]</span>
    </p>

    <h2>7. Hesabın sona ermesi</h2>
    <p>
        Hesabınızı istediğiniz zaman uygulamadan silebilirsiniz. Galerinin tek sahibiyseniz galeri verileri de kalıcı
        olarak silinir; bu işlem geri alınamaz. Şirket, koşulların ihlali halinde hesabı askıya alabilir veya kapatabilir.
    </p>

    <h2>8. Değişiklikler</h2>
    <p>
        Koşullar güncellenebilir. Önemli değişikliklerde yeni sürüm ({{ config('galeri.terms_version') }}) için
        girişte tekrar onayınız istenir.
    </p>

    <h2>9. Uygulanacak hukuk ve yetki</h2>
    <p>
        Türk hukuku uygulanır. <span class="placeholder">[Yetkili mahkeme/icra dairelerini belirleyin.]</span>
    </p>
@endsection
