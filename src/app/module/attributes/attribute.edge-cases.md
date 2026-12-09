# অ্যাট্রিবিউট মডিউল এজ কেস এবং বিজনেস রুলস (Attribute Module Edge Cases & Business Rules)

## ১. অথেনটিকেশন এবং রোল-ভিত্তিক অনুমোদন (Authentication & RBAC)

- **পাবলিক রিড এন্ডপয়েন্ট (Public Read Endpoints)**:
  - `GET /api/v1/attributes`
  - `GET /api/v1/attributes/:id`
  - `GET /api/v1/attributes/:slug/details`
  - `GET /api/v1/attributes/:attributeId/values`
  - `GET /api/v1/attributes/values/:valueId`
  - `GET /api/v1/attributes/category/:categoryId`
- **শুধুমাত্র অ্যাডমিন মিউটেশন এন্ডপয়েন্ট** (`auth("super_admin", "admin")`):
  - অ্যাট্রিবিউট তৈরি, আপডেট ও ডিলিট করা (`POST /`, `PATCH /:id`, `DELETE /:id`)।
  - অ্যাট্রিবিউট ভ্যালু তৈরি, আপডেট ও ডিলিট করা (`POST /:attributeId/values`, `PATCH /values/:valueId`, `DELETE /values/:valueId`)।
  - ক্যাটাগরি-অ্যাট্রিবিউট লিংক অ্যাসাইন, আপডেট ও রিমুভ করা (`POST /:attributeId/categories`, `PATCH /:attributeId/categories/:categoryId`, `DELETE /:attributeId/categories/:categoryId`)।
- ইমেজ আপলোডের রাউটগুলোতে `multerFactory`-এর আগে `auth(...)` চালানো হয়, যাতে অথেনটিকেশন বা পারমিশন না থাকলে ফাইল মেমোরিতে বাফার হওয়ার আগেই রিকোয়েস্ট রিজেক্ট হয়ে যায়।

## ২. ভ্যালিডেশন নিয়মাবলী (`attribute.validations.ts`)

- **UUID প্যারাম এবং রিলেশনাল আইডি**: সব রাউট প্যারাম (`id`, `attributeId`, `valueId`, `categoryId`) এবং বডি/কুয়েরির `categoryId` ফিল্ড `requiredUUID` দিয়ে UUID হিসেবে ভ্যালিডেট করা হয়।
- **Smallint সীমা**: `sortOrder` এবং `displayOrder` অবশ্যই `0` থেকে `32767`-এর মধ্যে পূর্ণসংখ্যা (integer) হতে হবে (PostgreSQL `smallint`-এর সাথে সামঞ্জস্য রেখে)।
- **দৈর্ঘ্য সীমাবদ্ধতা**: `attributes.name` এবং `attribute_values.value` হলো ট্রিম করা (trimmed) নন-এম্পটি স্ট্রিং, যার সর্বোচ্চ দৈর্ঘ্য `100` অক্ষর (`varchar(100)`)।
- **খালি আপডেট প্রতিরোধ (Empty Update Guard)**:
  - `PATCH /api/v1/attributes/:id` এবং `PATCH /api/v1/attributes/:attributeId/categories/:categoryId` রাউটে Zod `.refine(...)` ব্যবহার করে খালি বডি রিকোয়েস্ট বাতিল করা হয়।
  - `PATCH /api/v1/attributes/values/:valueId` রাউটে সার্ভিস লেয়ারে যাচাই করা হয় যেন অন্তত একটি বডি ফিল্ড অথবা একটি আপলোড করা `image` ফাইল থাকে।
- **কালার হেক্স (Color Hex) এবং ইমেজ URL**:
  - `colorHex` দেওয়া হলে তা অবশ্যই `#RGB`, `#RRGGBB` অথবা `#RRGGBBAA` ফরম্যাটে হতে হবে।
  - `imageUrl` দেওয়া হলে তা অবশ্যই একটি বৈধ `http`/`https` URL হতে হবে।

## ৩. অ্যাট্রিবিউট তৈরি, আপডেট ও ডিলিটের এজ কেস

- **স্লাগ তৈরি ও খালি স্লাগ প্রতিরোধ**:
  - `name` থেকে `generateValidatedSlug`-এর মাধ্যমে স্লাগ তৈরি করা হয় (ছোট হাতের অক্ষর, ট্রিম করা, সর্বোচ্চ ১২০ অক্ষর)।
  - যেসব নামে শুধুমাত্র সিম্বল বা পাংচুয়েশন থাকে এবং কোনো বৈধ স্লাগ তৈরি হয় না, সেগুলো `400 Bad Request` দিয়ে বাতিল করা হয়।
- **ডুপ্লিকেট নাম / স্লাগ প্রতিরোধ**:
  - অ্যাট্রিবিউট তৈরি বা নাম পরিবর্তনের সময় হুবহু `slug` ম্যাচ এবং কেস-ইনসেন্সিটিভ `name` ম্যাচ (`lower(name)`) উভয়ই পরীক্ষা করা হয় (আপডেটের ক্ষেত্রে নিজের রেকর্ড বাদ দিয়ে), এবং ডুপ্লিকেট হলে `409 Conflict` থ্রো করা হয়।
  - একসাথে একাধিক কনকারেন্ট রিকোয়েস্টের কারণে PostgreSQL ইউনিক কনস্ট্রেইন্ট (`23505`) ভঙ্গ হলে তা ধরে `409 Conflict`-এ রূপান্তর করা হয়।
- **ভ্যালু থাকলে `displayType` অপরিবর্তনীয়**:
  - কোনো অ্যাট্রিবিউটের অধীনে আগে থেকেই এক বা একাধিক `attribute_values` থাকলে তার `attributes.displayType` পরিবর্তন করা হলে `400 Bad Request` দিয়ে আটকে দেওয়া হয়, যাতে অসামঞ্জস্যপূর্ণ সোয়াচ ডেটা তৈরি না হয়।
- **ডিলিট এবং ফরেন-কি ইন্টিগ্রিটি**:
  - `variant_attribute_values.attributeValueId` কলামটি `attribute_values.id`-কে `ON DELETE RESTRICT` দিয়ে রেফারেন্স করে, যেখানে `attribute_values.attributeId` এবং `category_attributes.attributeId` হলো `ON DELETE CASCADE`।
  - `deleteAttributeById` ফাংশনটি `db.transaction`-এর ভেতরে চলে; ডিলিট করার আগে যাচাই করে কোনো ভ্যালু `variant_attribute_values`-এ ব্যবহৃত হচ্ছে কি না (ব্যবহৃত হলে `400 Bad Request` থ্রো করে) এবং অতিরিক্ত নিরাপত্তা হিসেবে `23503` এরর হ্যান্ডেল করে।
  - ডিলিট হওয়া ভ্যালুগুলোর Cloudinary সোয়াচ ইমেজগুলো ট্রানজেকশনের ভেতরে সংগ্রহ করে ট্রানজেকশন কমিট হওয়ার পর অ্যাসিঙ্ক্রোনাসভাবে ডিলিট করা হয়।

## ৪. অ্যাট্রিবিউট ভ্যালু এজ কেস

- **ডিসপ্লে টাইপ সামঞ্জস্য (`validateDisplayTypeValueFields`)**:
  - `text` অ্যাট্রিবিউটের ক্ষেত্রে `colorHex`, `imageUrl`, এবং আপলোড করা ইমেজ ফাইল গ্রহণ করা হয় না (`400 Bad Request`)।
  - `color_swatch` অ্যাট্রিবিউটের জন্য `colorHex` বাধ্যতামূলক এবং `imageUrl` বা ইমেজ ফাইল গ্রহণযোগ্য নয় (`400 Bad Request`)।
  - `image_swatch` অ্যাট্রিবিউটের জন্য আপলোড করা ইমেজ ফাইল অথবা `imageUrl` বাধ্যতামূলক এবং `colorHex` গ্রহণযোগ্য নয় (`400 Bad Request`)।
- **একই অ্যাট্রিবিউটে ডুপ্লিকেট ভ্যালু বনাম গ্লোবাল স্লাগ ইউনিকনেস**:
  - একই `attributeId`-এর ভেতরে কেস-ইনসেন্সিটিভ ডুপ্লিকেট `value` বা `slug` থাকলে `409 Conflict` থ্রো করা হয়।
  - যেহেতু `attribute_values.slug` পুরো টেবিল জুড়ে গ্লোবালি `UNIQUE`, তাই কোনো ভ্যালুর বেস স্লাগ অন্য অ্যাট্রিবিউটে ব্যবহৃত হয়ে থাকলে `resolveUniqueAttributeValueSlug` স্বয়ংক্রিয়ভাবে `<attributeSlug>-<baseSlug>` (অথবা প্রয়োজনে শেষে ছোট `nanoid` সাফিক্স যোগ করে, সর্বোচ্চ ১২০ অক্ষরের মধ্যে) ইউনিক স্লাগ তৈরি করে দেয়।
- **Cloudinary আপলোড ও ক্লিনআপ**:
  - `createAttributeValue` বা `updateAttributeValueById`-এ ফাইল আপলোড করার পর ডাটাবেজ অপারেশন ব্যর্থ হলে `catch` ব্লকে নতুন আপলোড করা Cloudinary ফাইলটি ডিলিট করে দেওয়া হয়।
  - আপডেটের সময় পুরোনো সোয়াচ ইমেজ প্রতিস্থাপন করলে বা ভ্যালু ডিলিট করলে, শুধুমাত্র `isCloudinaryUrl(url)` দ্বারা Cloudinary `/upload/` URL নিশ্চিত হলেই পুরোনো ইমেজটি ডিলিট করা হয় (যাতে এক্সটার্নাল URL-এ অকার্যকর `destroy(undefined)` কল না হয়)।
- **ডিলিটের সময় ভ্যারিয়েন্ট ব্যবহারের সুরক্ষা**:
  - `deleteAttributeValueById` ট্রানজেকশনের ভেতরে `variant_attribute_values` চেক করে এবং কোনো প্রোডাক্ট ভ্যারিয়েন্টে ভ্যালুটি ব্যবহৃত থাকলে `400 Bad Request` দিয়ে ডিলিট আটকে দেয়।

## ৫. ক্যাটাগরি-অ্যাট্রিবিউট অ্যাসাইনমেন্ট এজ কেস

- **এনটিটি এবং স্ট্যাটাস ভ্যালিডেশন**:
  - `assignAttributeToCategory` যাচাই করে `attribute` ও `category` উভয়ই ডাটাবেজে আছে কি না (`404 Not Found`), এবং `archived` ক্যাটাগরিতে অ্যাট্রিবিউট অ্যাসাইন করতে বাধা দেয় (`400 Bad Request`)।
- **ডুপ্লিকেট অ্যাসাইনমেন্ট প্রতিরোধ**:
  - ইনসার্টের আগে `(categoryId, attributeId)` জোড়া চেক করা হয় এবং `category_attribute_unique_idx`-এর `23505` ইউনিক ভায়োলেশনকে `409 Conflict`-এ রূপান্তর করা হয়।
- **N+1 কুয়েরি এড়ানো**:
  - `getAllAttributes` (যখন `includeValues=true`) এবং `getAttributesByCategoryId` ফাংশনে `inArray(...)` ব্যবহার করে একসাথে সব `attribute_values` একটি সিঙ্গেল কুয়েরিতে এনে মেমোরিতে `Map`-এর মাধ্যমে গ্রুপ করা হয়।
