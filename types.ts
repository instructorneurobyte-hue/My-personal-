
export interface Message {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: Date;
  attachments?: string[];
}

export interface Note {
  id: string;
  content: string;
  timestamp: Date;
}

export interface Reminder {
  id: string;
  title: string;
  time: string;
  completed: boolean;
}

export enum AppStatus {
  IDLE = 'IDLE',
  LISTENING = 'LISTENING',
  PROCESSING = 'PROCESSING',
  SPEAKING = 'SPEAKING',
  ERROR = 'ERROR'
}
