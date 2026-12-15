# Android APK Build uchun API Route Migratsiyasi

## Muammo

Next.js statik export (`output: "export"`) API route'larni qo'llab-quvvatlamaydi. Loyihada quyidagi API route'lar mavjud:

- `src/app/api/ai/analyze/route.ts` - AI tahlil
- `src/app/api/categories/route.ts` - Kategoriyalar
- `src/app/api/dashboard/route.ts` - Dashboard ma'lumotlari
- `src/app/api/export/route.ts` - Eksport
- `src/app/api/health/route.ts` - Sog'lik tekshiruvi
- `src/app/api/notifications/[id]/route.ts` - Bildirishnomalar
- `src/app/api/notifications/check-reminders/route.ts` - Eslatmalar tekshiruvi
- `src/app/api/notifications/route.ts` - Bildirishnomalar ro'yxati
- `src/app/api/recurring/[id]/pay/route.ts` - Doimiy to'lov
- `src/app/api/recurring/[id]/route.ts` - Doimiy to'lov tahriri
- `src/app/api/recurring/route.ts` - Doimiy to'lovlar ro'yxati
- `src/app/api/settings/route.ts` - Sozlamalar
- `src/app/api/transactions/[id]/route.ts` - Tranzaksiya tahriri
- `src/app/api/transactions/route.ts` - Tranzaksiyalar ro'yxati

## Yechim: Tauri Command'lariga migratsiya

Android APK to'liq ishlashi uchun barcha API route'larni Tauri command'lariga (Rust) o'tkazish kerak.

### Qadamlar:

#### 1. Rust dependencies qo'shish

`src-tauri/Cargo.toml` ga quyidagilarni qo'shing:

```toml
[dependencies]
# ... mavjud dependencies ...
sqlx = { version = "0.8", features = ["runtime-tokio-rustls", "postgres"] }
tokio = { version = "1", features = ["full"] }
chrono = { version = "0.4", features = ["serde"] }
uuid = { version = "1", features = ["v4", "serde"] }
```

#### 2. Tauri command'lar yaratish

Har bir API route uchun Tauri command yaratish kerak. Masalan:

**src-tauri/src/commands/transactions.rs:**
```rust
use serde::{Deserialize, Serialize};
use tauri::State;

#[derive(Serialize, Deserialize)]
pub struct Transaction {
    pub id: i32,
    pub amount: f64,
    pub category: String,
    pub description: String,
    pub date: String,
}

#[tauri::command]
pub async fn get_transactions() -> Result<Vec<Transaction>, String> {
    // Database'dan tranzaksiyalarni olish
    // ...
    Ok(vec![])
}

#[tauri::command]
pub async fn create_transaction(transaction: Transaction) -> Result<Transaction, String> {
    // Tranzaksiya yaratish
    // ...
    Ok(transaction)
}
```

#### 3. Command'larni ro'yxatga olish

`src-tauri/src/lib.rs` da command'larni qo'shing:

```rust
mod commands;
use commands::transactions::{get_transactions, create_transaction};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_http::init())
        .invoke_handler(tauri::generate_handler![
            greet_app,
            get_transactions,
            create_transaction,
            // boshqa command'lar...
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
```

#### 4. Frontend'da foydalanish

Frontend'da `fetch()` o'rniga Tauri `invoke()` dan foydalaning:

```typescript
import { invoke } from '@tauri-apps/api/core';

// Avval:
// const response = await fetch('/api/transactions');
// const data = await response.json();

// Endi:
const transactions = await invoke('get_transactions');
```

#### 5. Konfiguratsiya

`src-tauri/capabilities/default.json` ga yangi command'larni qo'shing:

```json
{
  "identifier": "default",
  "description": "Default capabilities",
  "windows": ["main"],
  "permissions": [
    "core:default",
    "notification:default",
    "http:default",
    // yangi command'lar uchun ruxsatlar
  ]
}
```

## Vaqtinchalik yechim (migratsiyagacha)

Agar tez orada migratsiya qilish imkoni bo'lmasa, quyidagi variantlarni ko'rib chiqishingiz mumkin:

1. **API route'larni chetlashtirish**: `src/app/api` papkasini build'dan chetlashtirish (Next.js config orqali)
2. **Tashqi API':** Backend'ni alohida server'da saqlash va Android app'dan shu server'ga murojaat qilish
3. **Client-side only:** Ma'lumotlarni localStorage'da saqlash (faqat demo uchun)

Lekin bu yechimlar to'liq funksional emas. To'g'ri yechim - Tauri command'lariga migratsiya.

## Qo'shimcha resurslar

- [Tauri Commands](https://tauri.app/v2/guides/features/command/)
- [Tauri + SQLx](https://tauri.app/v2/guides/architecture/frontend-communication/)
- [Tauri Android Guide](https://tauri.app/v2/guides/building/android/)
