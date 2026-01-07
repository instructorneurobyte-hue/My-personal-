
import React from 'react';
import { Note } from '../types';

interface NoteCardProps {
  note: Note;
  onDelete: (id: string) => void;
}

const NoteCard: React.FC<NoteCardProps> = ({ note, onDelete }) => {
  return (
    <div className="group bg-slate-800/50 border border-slate-700/50 p-4 rounded-xl mb-3 hover:border-blue-500/30 transition-all">
      <div className="flex justify-between items-start gap-2 mb-2">
        <span className="text-[10px] text-slate-500 font-mono">
          {note.timestamp.toLocaleDateString()}
        </span>
        <button 
          onClick={() => onDelete(note.id)}
          className="opacity-0 group-hover:opacity-100 text-slate-500 hover:text-red-400 transition-opacity"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
      <p className="text-sm text-slate-300 leading-snug truncate-2-lines">
        {note.content}
      </p>
    </div>
  );
};

export default NoteCard;
