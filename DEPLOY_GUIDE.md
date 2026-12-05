# 🚀 নতুন ক্লায়েন্ট তৈরি ও ডিপ্লয় গাইড (SingleTenant-Master)

## ১. নতুন ক্লায়েন্ট তৈরি করা (১-ক্লিক)

টার্মিনালে `D:\project\SingleTenant-Master` ফোল্ডারে নিচের যেকোনো ১টি কমান্ড চালান:

### কমান্ড দিয়ে (সবচেয়ে দ্রুত):
```powershell
npm run new-client -- my-shop-slug "My Shop Name"
```
**উদাহরণ:**
```powershell
npm run new-client -- taqwa-online-shop "Taqwa Online Shop"
```

### অথবা ইন্টার‍্যাক্টিভ মোডে (কিছু মনে রাখার দরকার নেই!):
```powershell
npm run new-client
```
*(এটা নিজেই ধাপে ধাপে slug, Store Name ও MongoDB URI জিজ্ঞেস করবে!)*

---

## ২. GitHub Environment-এ পেস্ট করা
কমান্ড শেষ হলে পুরো `.env` ফাইল **অটোমেটিক ক্লিপবোর্ডে কপি হয়ে যাবে**।
1. GitHub Repo → **Settings → Environments → New environment**
2. নাম দিন ক্লায়েন্টের `slug` (যেমন: `taqwa-online-shop`)
3. **Add environment secret** → Name: `ENV_FILE` → Value-তে **`Ctrl+V`** করে Save করুন।

---

## ৩. Git Push ও ডিপ্লয় করা
```powershell
git add . ; git commit -m "add new client" ; git push
```
তারপর GitHub → **Actions → Deploy SingleTenant Master to Vercel → Run workflow**:
- **ড্রপডাউন থেকে** শুধু নতুন ক্লায়েন্ট (যেমন: `taqwa-online-shop`) অথবা সবার জন্য **`all`** সিলেক্ট করে **Run workflow** ক্লিক করুন!
- *(নতুন ক্লায়েন্ট তৈরি করলে `npm run new-client` অটোমেটিক `clients.json` এবং `vercel-deploy.yml`-এর ড্রপডাউন লিস্ট আপডেট করে দেয় — হাতে এডিট করতে হয় না।)*

---

## ৪. টেমপ্লেট পরিবর্তন করা (নতুন MongoDB ক্লাস্টার / Vercel টিম)
- [.env.provisioner](.env.provisioner) ফাইল ওপেন করে `MONGODB_URI`, `VERCEL_ORG_ID`, `VERCEL_TOKEN` বা `R2_BUCKET_NAME` পরিবর্তন করলেই পরবর্তী সব নতুন ক্লায়েন্টে অটোমেটিক বসে যাবে।
- কমপ্লিট হয়ে যাওয়া ক্লায়েন্টের `.env.<slug>` ফাইলগুলো `._env.<slug>` রিনেম করে রাখুন (দুটোই `.gitignore`-এ সেফ)।
