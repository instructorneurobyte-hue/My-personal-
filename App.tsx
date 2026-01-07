
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Message, Note, Reminder, AppStatus } from './types';
import { geminiChat, generateSpeech } from './services/geminiService';
import { playPCM } from './services/audioService';
import ChatMessage from './components/ChatMessage';
import NoteCard from './components/NoteCard';

const App: React.FC = () => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [status, setStatus] = useState<AppStatus>(AppStatus.IDLE);
  const [statusText, setStatusText] = useState('My Personal Assistant');
  const [inputText, setInputText] = useState('');
  const [selectedFile, setSelectedFile] = useState<{ file: File, base64: string } | null>(null);
  
  const chatEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const appLogo = "https://miro.medium.com/v2/resize:fit:1080/1*ijvJz04mpMYJ42Dt4A0a0Q.jpeg"; 

  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.lang = 'bn-BD';
      recognition.continuous = false;
      recognition.interimResults = false;

      recognition.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        handleSendMessage(transcript);
      };

      recognition.onerror = (event: any) => {
        console.error('Recognition error:', event.error);
        setStatus(AppStatus.ERROR);
        setStatusText('সমস্যা হয়েছে, আবার চেষ্টা করুন');
      };

      recognition.onend = () => {
        if (status === AppStatus.LISTENING) {
          setStatus(AppStatus.IDLE);
          setStatusText('My Personal Assistant');
        }
      };

      recognitionRef.current = recognition;
    }
  }, [status]);

  const scrollToBottom = useCallback(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const reader = new FileReader();
      reader.onload = () => {
        const base64 = (reader.result as string).split(',')[1];
        setSelectedFile({ file, base64 });
        setStatusText(`ফাইল যুক্ত হয়েছে: ${file.name}`);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSendMessage = async (text: string) => {
    if (!text.trim() && !selectedFile) return;

    setStatus(AppStatus.PROCESSING);
    setStatusText('প্রসেস করা হচ্ছে...');
    const currentInput = text;
    setInputText('');
    
    const displayMessage = selectedFile ? (currentInput ? `${currentInput} [ফাইল: ${selectedFile.file.name}]` : `[ফাইল বিশ্লেষণ: ${selectedFile.file.name}]`) : currentInput;

    const userMsg: Message = {
      id: Date.now().toString(),
      role: 'user',
      text: displayMessage,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMsg]);

    try {
      const fileData = selectedFile ? { data: selectedFile.base64, mimeType: selectedFile.file.type } : undefined;
      let response = await geminiChat(currentInput || "এই ফাইলটি বিশ্লেষণ করুন", [], fileData);
      setSelectedFile(null);

      // Handle Function Calls
      if (response.functionCalls && response.functionCalls.length > 0) {
        for (const fc of response.functionCalls) {
          if (fc.name === 'saveNote') {
            const newNote: Note = {
              id: Date.now().toString(),
              content: fc.args.content as string,
              timestamp: new Date()
            };
            setNotes(prev => [newNote, ...prev]);
          } else if (fc.name === 'setReminder') {
             const newRem: Reminder = {
               id: Date.now().toString(),
               title: fc.args.title as string,
               time: fc.args.time as string,
               completed: false
             };
             setReminders(prev => [newRem, ...prev]);
          }
        }
        // Get confirmation from model
        response = await geminiChat(`আমি ${response.functionCalls.map(f => f.name === 'saveNote' ? 'নোটটি সেভ' : 'রিমাইন্ডারটি সেট').join(' এবং ')} করেছি। ব্যবহারকারীকে এটি বাংলায় নিশ্চিত করুন।`);
      }
      
      const assistantText = response.text || "আমি দুঃখিত, আমি ঠিক বুঝতে পারছি না।";
      const assistantMsg: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        text: assistantText,
        timestamp: new Date()
      };

      setMessages(prev => [...prev, assistantMsg]);
      
      // Voice response with 3-second delay
      setTimeout(async () => {
        try {
          setStatus(AppStatus.SPEAKING);
          setStatusText('কথা বলছি...');
          const audio = await generateSpeech(assistantText);
          if (audio) await playPCM(audio);
        } catch (voiceErr) {
          console.error("Voice playback error:", voiceErr);
        } finally {
          setStatus(AppStatus.IDLE);
          setStatusText('My Personal Assistant');
        }
      }, 3000); // 3000ms = 3 seconds delay

    } catch (err) {
      console.error(err);
      setStatus(AppStatus.ERROR);
      setStatusText('ত্রুটি হয়েছে');
      setTimeout(() => {
        setStatus(AppStatus.IDLE);
        setStatusText('My Personal Assistant');
      }, 3000);
    } finally {
      // Don't set IDLE here because we're waiting for the 3s delay and voice playback
      if (status === AppStatus.PROCESSING) {
        setStatusText('প্রসেস করা শেষ...');
      }
    }
  };

  const toggleListening = () => {
    if (!recognitionRef.current) {
      alert('আপনার ব্রাউজারে স্পিচ রিকগনিশন সাপোর্ট করে না।');
      return;
    }
    if (status === AppStatus.LISTENING) {
      recognitionRef.current.stop();
      setStatus(AppStatus.IDLE);
    } else {
      recognitionRef.current.start();
      setStatus(AppStatus.LISTENING);
      setStatusText('বলুন, আমি শুনছি...');
    }
  };

  return (
    <div className="flex h-screen bg-slate-950 text-slate-100 overflow-hidden font-['Hind_Siliguri']">
      
      {/* Sidebar - Desktop */}
      <aside className="hidden lg:flex flex-col w-80 bg-slate-900 border-r border-slate-800 p-6">
        <div className="flex items-center gap-4 mb-10">
          <div className="relative">
            <div className="absolute inset-0 bg-blue-500 blur-lg opacity-20 rounded-2xl"></div>
            <img src={appLogo} alt="Logo" className="w-14 h-14 rounded-2xl object-cover border border-white/10 relative" />
          </div>
          <div>
            <h1 className="text-xl font-bold bg-gradient-to-br from-blue-400 to-indigo-400 bg-clip-text text-transparent">Personal AI</h1>
            <p className="text-[10px] text-slate-500 uppercase tracking-widest font-mono">Assistant v1.5</p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto pr-2 space-y-8">
          <section>
            <div className="flex items-center justify-between mb-4 px-2">
              <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">নোটস ({notes.length})</h2>
            </div>
            {notes.length === 0 ? (
              <p className="text-xs text-slate-600 px-2 italic">কোনো সেভ করা নোট নেই</p>
            ) : (
              <div className="space-y-3">
                {notes.map(note => (
                  <NoteCard key={note.id} note={note} onDelete={(id) => setNotes(n => n.filter(x => x.id !== id))} />
                ))}
              </div>
            )}
          </section>

          {reminders.length > 0 && (
            <section>
              <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-4 px-2">রিমাইন্ডার ({reminders.length})</h2>
              <div className="space-y-2">
                {reminders.map(rem => (
                  <div key={rem.id} className="bg-slate-800/40 p-3 rounded-xl border border-slate-700/50 flex items-center justify-between group">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-200 truncate">{rem.title}</p>
                      <p className="text-[10px] text-blue-400 font-mono mt-0.5">{rem.time}</p>
                    </div>
                    <button onClick={() => setReminders(prev => prev.filter(r => r.id !== rem.id))} className="text-slate-600 hover:text-red-400 transition-colors p-1 opacity-0 group-hover:opacity-100">
                       <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col relative">
        {/* App Bar */}
        <header className="h-16 border-b border-slate-800 flex items-center justify-between px-6 bg-slate-900/50 backdrop-blur-md sticky top-0 z-10">
          <div className="flex items-center gap-3">
             <div className="lg:hidden w-8 h-8 rounded-lg overflow-hidden border border-blue-500/20">
                <img src={appLogo} alt="Logo" className="w-full h-full object-cover" />
             </div>
             <div className="flex items-center gap-3">
                <div className={`w-2.5 h-2.5 rounded-full transition-all duration-500 ${
                  status === AppStatus.PROCESSING || status === AppStatus.SPEAKING 
                    ? 'bg-amber-400 animate-pulse shadow-[0_0_12px_rgba(251,191,36,0.8)]' 
                    : status === AppStatus.LISTENING 
                    ? 'bg-red-500 animate-ping' 
                    : 'bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.4)]'
                }`}></div>
                <span className="text-sm font-medium text-slate-300 truncate max-w-[200px] md:max-w-none tracking-wide">{statusText}</span>
             </div>
          </div>
          <div className="hidden md:flex items-center gap-4 text-[10px] font-mono text-slate-600 tracking-[0.3em]">
            <span>SYSTEM SECURE</span>
            <div className="w-1 h-1 bg-slate-700 rounded-full"></div>
            <span>LATENCY: 24MS</span>
          </div>
        </header>

        {/* Chat Feed */}
        <div className="flex-1 overflow-y-auto p-4 md:p-8 space-y-6">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-4 max-w-2xl mx-auto">
               <div className="relative mb-8 group">
                  <div className="absolute inset-0 bg-blue-500 blur-[80px] opacity-10 group-hover:opacity-20 transition-opacity rounded-full"></div>
                  <img src={appLogo} className="w-32 h-32 rounded-[2.5rem] relative shadow-2xl border border-white/5 grayscale-[0.2] group-hover:grayscale-0 transition-all duration-700" alt="Logo" />
               </div>
               <h3 className="text-4xl font-bold text-slate-100 mb-4 tracking-tight">আসসালামু আলাইকুম, আমি Personal AI</h3>
               <p className="text-slate-500 leading-relaxed text-lg">
                 আপনার দৈনন্দিন কাজের পার্সোনাল এআই সহকারী। আমি ফাইল পড়তে পারি, নোট নিতে পারি এবং কথা বলতে পারি।
               </p>
               <div className="mt-12 flex flex-wrap justify-center gap-3 opacity-60">
                 <span className="px-4 py-2 bg-slate-900 border border-slate-800 rounded-full text-xs font-medium">নোট সেভ করুন</span>
                 <span className="px-4 py-2 bg-slate-900 border border-slate-800 rounded-full text-xs font-medium">ফাইল বিশ্লেষণ</span>
                 <span className="px-4 py-2 bg-slate-900 border border-slate-800 rounded-full text-xs font-medium">ভয়েস কমান্ড</span>
               </div>
            </div>
          ) : (
            <div className="max-w-4xl mx-auto w-full space-y-6">
              {messages.map(msg => <ChatMessage key={msg.id} message={msg} />)}
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        {/* Input Dock */}
        <div className="p-4 md:p-8 pt-0">
          <div className="max-w-4xl mx-auto">
            <div className="flex items-end gap-3 bg-slate-900/60 p-2 rounded-[2.5rem] border border-slate-800 focus-within:border-blue-500/50 focus-within:ring-4 focus-within:ring-blue-500/5 transition-all shadow-2xl backdrop-blur-xl">
              
              <input 
                type="file" 
                ref={fileInputRef} 
                onChange={handleFileChange} 
                className="hidden" 
                accept="image/*,.pdf,.txt,.doc,.docx"
              />

              <button 
                onClick={() => fileInputRef.current?.click()}
                className={`p-4 rounded-full transition-all duration-300 flex items-center justify-center ${selectedFile ? 'bg-blue-600/20 text-blue-400' : 'text-slate-500 hover:text-blue-400 hover:bg-slate-800/50'}`}
                title="ফাইল আপলোড করুন"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
                </svg>
              </button>

              <div className="flex-1 relative flex items-center min-h-[56px]">
                <textarea
                  rows={1}
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSendMessage(inputText);
                    }
                  }}
                  placeholder={selectedFile ? `সংযুক্ত: ${selectedFile.file.name}` : "এখানে আপনার প্রশ্ন লিখুন..."}
                  className="w-full bg-transparent py-4 px-2 focus:outline-none text-slate-200 resize-none text-base md:text-lg placeholder:text-slate-600"
                />
                
                <button
                  onClick={() => handleSendMessage(inputText)}
                  disabled={(status === AppStatus.PROCESSING) || (!inputText.trim() && !selectedFile)}
                  className="p-3 bg-blue-600 text-white rounded-2xl hover:bg-blue-500 disabled:opacity-0 disabled:scale-90 transition-all shadow-lg shadow-blue-600/30"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                  </svg>
                </button>
              </div>

              <button
                onClick={toggleListening}
                className={`w-14 h-14 rounded-full flex items-center justify-center transition-all duration-500 ${
                  status === AppStatus.LISTENING 
                    ? 'bg-red-600 text-white scale-110 shadow-red-600/40' 
                    : 'bg-slate-800/80 text-blue-400 hover:bg-slate-700/80 hover:text-blue-300'
                } shadow-xl border border-slate-700/50`}
              >
                <svg className={`w-7 h-7 ${status === AppStatus.LISTENING ? 'animate-pulse' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                </svg>
              </button>
            </div>
            <p className="text-center text-[9px] text-slate-700 mt-4 font-mono tracking-[0.4em] uppercase select-none">
              Secured AI Engine v2.0.4 • 2024
            </p>
          </div>
        </div>
      </main>
    </div>
  );
};

export default App;
