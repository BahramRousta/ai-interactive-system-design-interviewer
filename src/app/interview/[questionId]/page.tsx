'use client';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { InterviewView } from '@/components/interview/InterviewView';

export default function InterviewPage() {
  const { questionId } = useParams<{ questionId: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const backend = (searchParams.get('backend') || 'opencode') as 'opencode' | 'mimo';

  return <InterviewView questionId={questionId} backend={backend} onExit={() => router.push('/')} />;
}
