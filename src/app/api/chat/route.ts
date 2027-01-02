import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/db';
import GlobalSettings from '@/models/GlobalSettings';
import { retrieveRelevantContext } from '@/services/ragService';
import { getChatResponse, StoreProfile } from '@/services/geminiService';
import { auth } from '@/auth';

const MAX_MESSAGES = 20;
const MAX_CONTENT_LENGTH = 2000;

export async function POST(req: NextRequest) {
  try {
    const session = await auth();

    // Fetch raw GlobalSettings on the server so decrypted AI keys are available
    // (getCachedSettings strips aiConfig keys for public HTML security)
    await connectToDatabase();
    const settingsDoc = await GlobalSettings.findOne().sort({ updatedAt: -1 }).lean();
    const settings: any = settingsDoc || {};
    const aiConfig = settings.aiConfig || {};
    if (aiConfig.enabled !== true) {
      return NextResponse.json({ error: 'AI Chatbot is currently turned off.' }, { status: 403 });
    }

    const apiKey =
      aiConfig.geminiApiKey ||
      process.env.GEMINI_API_KEY ||
      process.env.NEXT_PUBLIC_GEMINI_API_KEY ||
      '';
    const openRouterApiKey =
      aiConfig.openRouterApiKey ||
      process.env.OPENROUTER_API_KEY ||
      '';

    if (!apiKey && !openRouterApiKey) {
      console.error('AI Keys (Gemini / OpenRouter) are missing');
      return NextResponse.json(
        { error: 'AI Service Unavailable. Gemini or OpenRouter API Key is not configured.' },
        { status: 503 }
      );
    }

    const { messages } = await req.json();

    if (!messages || !Array.isArray(messages)) {
      return NextResponse.json({ error: 'Messages are required' }, { status: 400 });
    }

    const validatedMessages = messages
      .filter((msg: any) => {
        return (
          msg &&
          typeof msg === 'object' &&
          typeof msg.content === 'string' &&
          msg.content.trim().length > 0 &&
          (msg.role === 'user' || msg.role === 'assistant')
        );
      })
      .map((msg: any) => ({
        role: msg.role,
        content: msg.content.substring(0, MAX_CONTENT_LENGTH),
      }));

    if (validatedMessages.length === 0) {
      return NextResponse.json({ error: 'Valid messages are required' }, { status: 400 });
    }

    if (validatedMessages.length > MAX_MESSAGES) {
      return NextResponse.json({ error: `Too many messages. Max allowed: ${MAX_MESSAGES}` }, { status: 422 });
    }

    // Extract the latest message and history
    const latestMessageObj = validatedMessages[validatedMessages.length - 1];
    if (latestMessageObj.role !== 'user') {
      return NextResponse.json({ error: 'Latest message must be from user' }, { status: 400 });
    }
    const latestMessage = latestMessageObj.content;
    const history = validatedMessages.slice(0, -1).map((msg: any) => ({
      role: msg.role === 'assistant' ? ('model' as const) : ('user' as const),
      parts: msg.content,
    }));

    // Retrieve real-time relevant database records (vector search if Gemini key present + keyword/catalog fallback)
    const context = await retrieveRelevantContext(latestMessage, (session?.user as any)?.id, apiKey || undefined);
    console.log("RAG Context retrieved, length:", context ? context.length : 0);

    const storeProfile: StoreProfile = {
      storeName: settings.brandName || process.env.NEXT_PUBLIC_STORE_NAME || 'Store',
      description: settings.footerDescription || settings.metaDescription || '',
      email: settings.contact?.email || process.env.NEXT_PUBLIC_SUPPORT_EMAIL || '',
      phone: settings.contact?.phone || process.env.NEXT_PUBLIC_SUPPORT_PHONE || '',
      address: settings.contact?.address || '',
      whatsapp: settings.socialLinks?.whatsapp || '',
      deliveryChargeInsideDhaka: settings.deliveryChargeInsideDhaka ?? 60,
      deliveryChargeOutsideDhaka: settings.deliveryChargeOutsideDhaka ?? 120,
      freeDeliveryThreshold: settings.freeDeliveryThreshold ?? 0,
      appUrl: req.nextUrl.origin || process.env.NEXT_PUBLIC_APP_URL || '',
    };

    const response = await getChatResponse(
      latestMessage,
      history,
      context,
      apiKey,
      openRouterApiKey,
      storeProfile
    );

    return NextResponse.json({ message: response });
  } catch (error: any) {
    console.error('Chat API Error:', error);
    return NextResponse.json({ error: 'Failed to connect to AI' }, { status: 500 });
  }
}
