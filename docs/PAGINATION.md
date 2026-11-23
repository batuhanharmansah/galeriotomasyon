# Sayfalama ve arama sözleşmesi (FAZ 3)

## API

Tüm liste uçları Laravel paginator JSON'u döner (`data`, `current_page`, `last_page`, `per_page`, `total`, `next_page_url`, `links`…).

| Parametre   | Anlam                                                                                    |
|-------------|------------------------------------------------------------------------------------------|
| `per_page`  | Varsayılan **25**, en az 1, en çok **100** (`App\Support\Pagination::perPage()`)         |
| `page`      | 1'den başlar                                                                             |
| `q`         | Sunucu tarafı arama (kırpılır, en çok 100 karakter, LIKE joker karakterleri kaçırılır)   |

Sayfalamalı uçlar ve `q` ile aranan alanlar:

| Uç                  | `q` alanları                                         | Ek filtreler                  |
|---------------------|------------------------------------------------------|-------------------------------|
| `/v1/contacts`      | name, phone, email, tax_id                           | `type`                        |
| `/v1/vehicles`      | plate, vin                                           | `status`                      |
| `/v1/expenses`      | description, kategori adı, araç plakası              | `vehicle_id`, `category_id`   |
| `/v1/instruments`   | party_name, serial_number, bank_name                 | `status`, `direction`         |
| `/v1/vehicle-sales` | sale_invoice_no, araç plakası, cari adı              | —                             |
| `/v1/employees`     | name, title, department, phone                       | —                             |
| `/v1/products`      | name, sku, barcode                                   | —                             |
| `/v1/quotes`        | title, cari adı                                      | `status`                      |
| `/v1/fixed-assets`  | name                                                 | —                             |
| `/v1/partners`      | name                                                 | —                             |
| `/v1/loans`         | lender_name                                          | —                             |
| `/v1/audit-logs`    | —                                                    | `action` (varsayılan 30)      |
| `/v1/admin/tenants` | name, slug, tax_id                                   | `unpaid_registration_fee`     |

Sıralama, aynı sıralama değerine sahip kayıtların sayfalar arasında tekrar/atlama yapmaması için `id` ile tamamlanır.

LIKE kaçışı `ESCAPE '!'` ile yapılır (`Pagination::likeSql()` + `Pagination::likePattern()`); MySQL ve SQLite'ta aynı davranır.

## Mobil

- `src/hooks/usePaginatedResource.ts`: `useResource`'un sayfalı karşılığı (`items`, `total`, `loadMore`, `retryLoadMore`, `reload`, `loadingMore`, …). `deps` değişince (arama/filtre) baştan yükler, eski yanıtları yok sayar, sonraki sayfada `id` ile tekilleştirir.
- `Screen` bileşeni `onEndReached` / `onEndReachedThreshold` alır; `LoadMoreFooter` "Daha fazla yükleniyor…" ve "Tekrar dene" gösterir.
- `EntityPickerModal` artık `loadPage({ q, page })` alır (sunucu tarafı arama + sonsuz kaydırma); `useContactPickerLoader` / `useVehiclePickerLoader` hazır yükleyicilerdir. `onSelect(id, entity)` seçilen kaydın etiketini de verir.

## Web panel

`public/js/panel-crud.js`: `renderPagedTable()` ilk sayfayı çizer ve tbody'nin sonuna "Daha fazla yükle (25 / 120)" satırı ekler (tablo yapısı değişmez). Seçim kutuları (`<select>`) için `apiAllPages()` en çok 10 sayfa × 100 kaydı birleştirir.
