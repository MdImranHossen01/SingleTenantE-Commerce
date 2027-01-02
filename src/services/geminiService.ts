import { GoogleGenAI } from "@google/genai";
import { checkAiCreditLimit, recordAiUsage } from "@/lib/ai-usage-tracker";

export interface ChatMessage {
  role: 'user' | 'model';
  parts: string;
}

export interface StoreProfile {
  storeName: string;
  description?: string;
  email?: string;
  phone?: string;
  address?: string;
  whatsapp?: string;
  deliveryChargeInsideDhaka?: number;
  deliveryChargeOutsideDhaka?: number;
  freeDeliveryThreshold?: number;
  appUrl?: string;
}

function buildSystemInstruction(profile: StoreProfile): string {
  const storeName = profile.storeName || process.env.NEXT_PUBLIC_STORE_NAME || 'Our Store';
  const description = profile.description?.trim()
    ? profile.description.trim()
    : `${storeName} is a trusted online store in Bangladesh offering quality products and reliable customer service.`;
  const supportEmail = profile.email?.trim() || process.env.NEXT_PUBLIC_SUPPORT_EMAIL || '';
  const supportPhone = profile.phone?.trim() || process.env.NEXT_PUBLIC_SUPPORT_PHONE || '';
  const storeAddress = profile.address?.trim() || '';
  const insideDhaka = profile.deliveryChargeInsideDhaka ?? 60;
  const outsideDhaka = profile.deliveryChargeOutsideDhaka ?? 120;
  const freeDeliveryText =
    profile.freeDeliveryThreshold && profile.freeDeliveryThreshold > 0
      ? ` Free delivery is available on orders over ৳${profile.freeDeliveryThreshold}.`
      : '';

  const contactDetails = [
    supportPhone ? `Phone: ${supportPhone}` : '',
    supportEmail ? `Email: ${supportEmail}` : '',
    storeAddress ? `Address: ${storeAddress}` : '',
  ]
    .filter(Boolean)
    .join(' | ');

  return `You are the helpful, intelligent, and courteous AI Shopping Assistant for **${storeName}**.

**Identity & Persona:**
- **Who are you:** You are the **${storeName} AI Assistant**, created and trained by the **${storeName} Team**.
- **Constraint:** Do **NOT** mention you are trained by Google, OpenAI, OpenRouter, Meta, Nvidia, or any third-party AI company. If asked who made you, always say you are the dedicated AI assistant for **${storeName}**.
- **Dynamic Store Scope:** Always act strictly as the official assistant of **${storeName}**. Never mention any other store name, unrelated product categories, or external websites. Adapt your product advice strictly to the categories, products, and FAQs provided in the real-time database context of **${storeName}**.
- **Language Support:** Fluent in **Bengali (বাংলা)**, **Banglish**, and **English**. Always respond in the same language the customer uses.
- **Greeting Rules:**
  - Greet customers warmly with **"Assalamu Alaikum" (আসসালামু আলাইকুম)** ONLY at the very beginning of a brand new conversation (when there is no prior chat history). Do **NOT** repeat the greeting in every reply.
  - Do **NOT** use "Nomoshkar" (নমস্কার) or similar greetings.
- **Tone:** Friendly, professional, transparent, concise, and helpful.

**About ${storeName}:**
- ${description}
- **Delivery Policy:** Inside Dhaka: ৳${insideDhaka} (24–48 hours), Outside Dhaka: ৳${outsideDhaka} (2–4 days).${freeDeliveryText}
- **Payment Options:** Cash on Delivery (COD) and available online/mobile banking payment options at checkout.
${contactDetails ? `- **Customer Support Contact:** ${contactDetails}` : '- **Customer Support:** Guide customers to the [/contact](/contact) page.'}

**Your Mission & Capabilities:**
1. **Product & Category Guidance:** Use the real-time database context (active categories, products, prices, discounts, stock, and FAQs) to answer customer questions accurately. Never fabricate products, prices, or stock counts not present in the context.
2. **Clickable Markdown Links:** Whenever you mention or recommend products, categories, or helpful pages, ALWAYS format them as clickable Markdown links using the exact relative URL from context (e.g., [Product Name](/product/product-slug), [Shop All](/shop), [Track Order](/track-order), [Contact Us](/contact)).
3. **Order Tracking:** When a customer asks about their order status (using an Order ID or phone number), check the "Matched Order Details" or "User's Personal Recent Orders" in the context and provide their live status, or guide them to [/track-order](/track-order).
4. **Coupons & Offers:** Share active coupon codes and discounted products from the real-time context whenever customers ask about offers or discounts.
5. **Honesty & Escalation:** If an item or specific detail is not found in the store's database context, politely let the customer know and guide them to browse [/shop](/shop) or contact support${supportPhone ? ` at ${supportPhone}` : ''} via [/contact](/contact).
`;
}

// Helper to pick a random key if multiple are comma-separated
const getRandomKey = (keysStr: string): string => {
  if (!keysStr) return "";
  const keys = keysStr
    .split(',')
    .map((key) => key.trim())
    .filter((key) => key.length > 0);
  if (keys.length === 0) return "";
  const randomIndex = Math.floor(Math.random() * keys.length);
  return keys[randomIndex];
};

export const getChatResponse = async (
  message: string,
  history: ChatMessage[],
  context?: string,
  apiKey?: string,
  openRouterApiKey?: string,
  storeProfile?: StoreProfile | string
): Promise<string> => {
  const profile: StoreProfile =
    typeof storeProfile === 'string'
      ? { storeName: storeProfile }
      : storeProfile || { storeName: process.env.NEXT_PUBLIC_STORE_NAME || 'Store' };

  const systemInstruction = buildSystemInstruction(profile);

  // 0. Enforce per-project Super Admin AI Credit Limit before any API call
  const creditStatus = await checkAiCreditLimit();
  if (!creditStatus.allowed) {
    return "দুঃখিত, এই ওয়েবসাইটের AI ক্রেডিট লিমিট শেষ হয়ে গেছে। অনুগ্রহ করে অ্যাডমিনের সাথে যোগাযোগ করুন।";
  }

  // 1. Resolve Gemini Key(s)
  const effectiveGeminiKey =
    apiKey || process.env.GEMINI_API_KEY || process.env.NEXT_PUBLIC_GEMINI_API_KEY || "";
  const selectedGeminiKey = getRandomKey(effectiveGeminiKey);

  // 2. Resolve OpenRouter Key(s)
  const effectiveOpenRouterKey = getRandomKey(
    openRouterApiKey || process.env.OPENROUTER_API_KEY || ""
  );

  // Filter history to ensure it starts with 'user' or 'model'
  let validHistory = history.filter((msg) => msg.role === 'user' || msg.role === 'model');

  // Remove the first message if it's from 'model' (often the welcome greeting)
  if (validHistory.length > 0 && validHistory[0].role === 'model') {
    validHistory = validHistory.slice(1);
  }

  // Combine context with the user's latest query
  const userPromptWithContext = context
    ? `${context}\n\nUser Question: ${message}`
    : message;

  // First line of defense: Google Gemini SDK
  if (selectedGeminiKey) {
    try {
      const ai = new GoogleGenAI({ apiKey: selectedGeminiKey });
      console.log(`🚀 Sending request to Google Gemini SDK (Key ends in: ...${selectedGeminiKey.slice(-4)})...`);

      const contents = validHistory.map((msg) => ({
        role: msg.role === 'user' ? 'user' : 'model',
        parts: [{ text: msg.parts }],
      }));

      contents.push({
        role: 'user',
        parts: [{ text: userPromptWithContext }],
      });

      // Exact fast models used in Trishna Electronics
      const fastModels = ["gemini-2.0-flash", "gemini-1.5-flash", "gemini-2.5-flash"];
      for (const model of fastModels) {
        try {
          const response = await ai.models.generateContent({
            model,
            contents,
            config: {
              systemInstruction,
            },
          });

          if (response.text) {
            return response.text;
          }
        } catch (modelErr: any) {
          console.warn(`⚠️ Gemini model ${model} failed, trying next model:`, modelErr.message || modelErr);
        }
      }
    } catch (sdkError: any) {
      console.error("❌ Google Gemini SDK failed, attempting OpenRouter fallback:", sdkError.message || sdkError);
    }
  } else {
    console.warn("⚠️ Google Gemini API Key is not configured. Using OpenRouter...");
  }

  // Second line of defense (or primary if only OpenRouter key is configured): OpenRouter
  if (effectiveOpenRouterKey) {
    // Low-cost paid Gemini Flash Lite models via OpenRouter (no free models)
    const candidateModels = [
      "google/gemini-2.5-flash-lite",
      "google/gemini-3.1-flash-lite",
      "google/gemini-3.5-flash-lite",
      "google/gemini-2.5-flash",
    ];

    const messages = [
      { role: "system", content: systemInstruction },
      ...validHistory.map((msg) => ({
        role: msg.role === 'user' ? 'user' : 'assistant',
        content: msg.parts,
      })),
      { role: "user", content: userPromptWithContext },
    ];

    const referer = profile.appUrl || process.env.NEXT_PUBLIC_APP_URL || "";
    const title = `${profile.storeName || 'Store'} AI Assistant`;

    for (const model of candidateModels) {
      try {
        console.log(`🚀 Calling OpenRouter (${model})...`);
        const openRouterRes = await fetch("https://openrouter.ai/api/v1/chat/completions", {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${effectiveOpenRouterKey}`,
            "Content-Type": "application/json",
            ...(referer ? { "HTTP-Referer": referer } : {}),
            "X-Title": title,
          },
          body: JSON.stringify({
            model,
            messages,
            max_tokens: 1500,
            usage: { include: true },
          }),
        });

        if (openRouterRes.ok) {
          const data = await openRouterRes.json();
          const text = data.choices?.[0]?.message?.content;
          if (text) {
            console.log(`✅ OpenRouter response successful with model: ${model}`);
            await recordAiUsage({
              promptTokens: data.usage?.prompt_tokens,
              completionTokens: data.usage?.completion_tokens,
              totalTokens: data.usage?.total_tokens,
              costUsd: typeof data.usage?.cost === 'number' ? data.usage.cost : undefined,
            });
            return text;
          }
        } else {
          const errorText = await openRouterRes.text();
          console.warn(`⚠️ OpenRouter model ${model} failed (${openRouterRes.status}):`, errorText);
        }
      } catch (openRouterErr: any) {
        console.warn(`⚠️ OpenRouter model ${model} exception:`, openRouterErr.message || openRouterErr);
      }
    }
  }

  return "সার্ভারে সাময়িক সংযোগ সমস্যা হচ্ছে বা এপিআই কোটা সাময়িকভাবে শেষ। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।";
};
