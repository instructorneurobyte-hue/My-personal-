
import { GoogleGenAI, Type, Modality, FunctionDeclaration } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

const saveNoteFn: FunctionDeclaration = {
  name: 'saveNote',
  parameters: {
    type: Type.OBJECT,
    description: 'Save a new note for the user.',
    properties: {
      content: {
        type: Type.STRING,
        description: 'The content of the note in Bengali.',
      },
    },
    required: ['content'],
  },
};

const setReminderFn: FunctionDeclaration = {
  name: 'setReminder',
  parameters: {
    type: Type.OBJECT,
    description: 'Set a reminder for the user.',
    properties: {
      title: {
        type: Type.STRING,
        description: 'What to remind about.',
      },
      time: {
        type: Type.STRING,
        description: 'Time of reminder (e.g. 5:00 PM).',
      }
    },
    required: ['title', 'time'],
  },
};

export const geminiChat = async (
  prompt: string, 
  history: any[] = [], 
  fileData?: { data: string; mimeType: string }
) => {
  const contents: any = { parts: [] };
  
  if (fileData) {
    contents.parts.push({
      inlineData: {
        data: fileData.data,
        mimeType: fileData.mimeType
      }
    });
  }
  
  contents.parts.push({ text: prompt });

  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: contents,
    config: {
      systemInstruction: `You are Personal AI, a friendly Bengali personal AI assistant. 
      You help users with their tasks, analyze files, take notes, and set reminders.
      Always respond in natural, polite Bengali. Use "আসসালামু আলাইকুম" as your primary greeting.
      Current time is ${new Date().toLocaleString()}.`,
      tools: [{ functionDeclarations: [saveNoteFn, setReminderFn] }],
    },
  });

  return response;
};

export const generateSpeech = async (text: string) => {
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash-preview-tts",
    contents: [{ parts: [{ text: `Say naturally in Bengali: ${text}` }] }],
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: 'Kore' },
        },
      },
    },
  });

  return response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
};
