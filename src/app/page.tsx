'use client';
/**
 * ArchitectAI — entry page.
 * Switches between HomePage (question picker) and InterviewView (whiteboard + chat).
 */
import { useState } from 'react';
import { HomePage } from '@/components/interview/HomePage';
import { InterviewView } from '@/components/interview/InterviewView';

export default function Home() {
  const [questionId, setQuestionId] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  function handleStart(id: string) {
    setStarting(true);
    setQuestionId(id);
  }

  function handleExit() {
    setQuestionId(null);
    setStarting(false);
  }

  if (questionId) {
    return <InterviewView questionId={questionId} onExit={handleExit} />;
  }
  return <HomePage onStart={handleStart} starting={starting} />;
}
