<?php

namespace App\Support;

final class AuditActionDictionary
{
    public static function label(string $action): string
    {
        return match ($action) {
            'auth.login' => 'Giriş yapıldı',
            'auth.logout' => 'Çıkış yapıldı',
            'auth.terms_accepted' => 'Kullanım koşulları kabul edildi',
            'auth.password_changed' => 'Şifre değiştirildi',
            'auth.password_reset_by_admin' => 'Şifre yönetici tarafından sıfırlandı',
            'account.deleted' => 'Hesap silindi',
            'account.exported' => 'Kişisel veriler dışa aktarıldı',
            'tenant.exported' => 'Galeri verisi dışa aktarıldı',
            'vehicle.created' => 'Araç eklendi',
            'vehicle.updated' => 'Araç güncellendi',
            'vehicle.deleted' => 'Araç silindi',
            'vehicle.photo_uploaded' => 'Araç fotoğrafı yüklendi',
            'vehicle.photo_deleted' => 'Araç fotoğrafı silindi',
            'vehicle_sale.created' => 'Araç satışı oluşturuldu',
            'vehicle_sale.cancelled' => 'Araç satışı iptal edildi',
            'expense.created' => 'Masraf eklendi',
            'expense.updated' => 'Masraf güncellendi',
            'expense.deleted' => 'Masraf silindi',
            'contact.created' => 'Cari eklendi',
            'contact.updated' => 'Cari güncellendi',
            'contact.deleted' => 'Cari silindi',
            'contact.movement_created' => 'Cari hareketi eklendi',
            'treasury.account_created' => 'Kasa/banka hesabı oluşturuldu',
            'treasury.account_updated' => 'Kasa/banka hesabı güncellendi',
            'treasury.account_deleted' => 'Kasa/banka hesabı silindi',
            'treasury.movement' => 'Kasa hareketi',
            'treasury.transfer' => 'Kasa transferi',
            'instrument.created' => 'Çek/senet eklendi',
            'instrument.updated' => 'Çek/senet güncellendi',
            'instrument.deleted' => 'Çek/senet silindi',
            'loan.created' => 'Kredi eklendi',
            'loan.updated' => 'Kredi güncellendi',
            'loan.deleted' => 'Kredi silindi',
            'loan.installment_paid' => 'Kredi taksidi ödendi',
            'employee.created' => 'Personel eklendi',
            'employee.updated' => 'Personel güncellendi',
            'employee.deleted' => 'Personel silindi',
            'payroll.created' => 'Bordro ödemesi eklendi',
            'payroll.deleted' => 'Bordro ödemesi silindi',
            'platform.tenant_suspended' => 'Galeri askıya alındı',
            'platform.tenant_resumed' => 'Galeri yeniden aktif',
            'platform.subscription_updated' => 'Abonelik güncellendi',
            'platform.registration_fee_updated' => 'Kayıt ücreti güncellendi',
            'platform.tenant_provisioned' => 'Galeri ve sahip hesabı oluşturuldu',
            'partner.created' => 'Ortak eklendi',
            'partner.updated' => 'Ortak güncellendi',
            'partner.deleted' => 'Ortak silindi',
            'tenant.member_permissions_updated' => 'Ekip üyesi yetkileri güncellendi',
            default => $action,
        };
    }
}
