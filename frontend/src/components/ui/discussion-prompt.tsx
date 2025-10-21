"use client";

import { useState, useEffect } from 'react';
import { X, MessageSquare, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface DiscussionPromptProps {
  isOpen: boolean;
  onClose: () => void;
  onJoinDiscussion: () => void;
  onDontShowAgain: () => void;
  articleTitle: string;
}

export function DiscussionPrompt({ isOpen, onClose, onJoinDiscussion, onDontShowAgain, articleTitle }: DiscussionPromptProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!isOpen || !mounted) return null;

  // Create portal to render at document body level
  const modalContent = (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100vw',
        height: '100vh',
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 9999,
        margin: 0,
        padding: 0
      }}
    >
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4 p-6 relative">
        <button
          onClick={onClose}
          className="absolute top-3 right-3 text-gray-400 hover:text-gray-600"
          aria-label="Close"
        >
          <X className="w-5 h-5" />
        </button>
        
        <div className="text-center">
          <div className="flex justify-center mb-4">
            <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center text-blue-600">
              <MessageSquare className="w-6 h-6" />
            </div>
          </div>
          
          <h3 className="text-xl font-semibold text-gray-900 mb-2">
            Join the Discussion
          </h3>
          
          <p className="text-gray-600 mb-4">
            You've commented on "<span className="font-medium">{articleTitle}</span>". 
            Would you like to join the ongoing discussion about this topic?
          </p>
          
          <div className="space-y-3">
            <div className="flex items-center justify-center space-x-2 text-sm text-gray-500">
              <Users className="w-4 h-4" />
              <span>Connect with others discussing this topic</span>
            </div>
            
            <div className="space-y-3">
              <div className="flex space-x-3">
                <Button
                  variant="outline"
                  onClick={onClose}
                  className="flex-1"
                >
                  Maybe Later
                </Button>
                <Button
                  onClick={onJoinDiscussion}
                  className="flex-1 bg-blue-600 hover:bg-blue-700"
                >
                  Join Discussion
                </Button>
              </div>
              
              <div className="pt-2 border-t border-gray-200">
                <Button
                  variant="ghost"
                  onClick={onDontShowAgain}
                  className="w-full text-sm text-gray-500 hover:text-gray-700"
                >
                  Do not show again
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  // Use createPortal to render at document body level
  if (typeof window !== 'undefined') {
    const { createPortal } = require('react-dom');
    return createPortal(modalContent, document.body);
  }

  return null;
}
