import React, { useEffect, useRef, useState } from 'react';
import {
  Mic,
  Square,
  Upload,
  Video,
  Send,
  Save,
  CheckCircle2,
  Clock,
  FileText,
} from 'lucide-react';
import { apiFetch, formatDateTime, uploadFile } from '../lib/api';
import {
  ExternalLinkResource,
  MaterialItem,
  PostClassAssignment,
  Submission,
} from '../types';
import { ExternalLinkCard, MaterialPreviewCard } from './ResourceCards';
import { AIFeedbackView } from './AIFeedbackView';

interface StudentSubmissionStudioProps {
  assignment: PostClassAssignment;
  submission?: Submission;
  attachedLinks: ExternalLinkResource[];
  onClose: () => void;
  onRefresh: () => Promise<void>;
}

export const StudentSubmissionStudio: React.FC<StudentSubmissionStudioProps> = ({
  assignment,
  submission,
  attachedLinks,
  onClose,
  onRefresh,
}) => {
  const [textContent, setTextContent] = useState(submission?.textContent || '');
  const [transcript, setTranscript] = useState(submission?.transcript || '');
  const [mediaFiles, setMediaFiles] = useState<MaterialItem[]>(submission?.mediaFiles || []);
  const [completedLinkIds, setCompletedLinkIds] = useState<string[]>(
    submission?.completedLinkIds || []
  );

  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Audio/Video Recorder state
  const [recordingMode, setRecordingMode] = useState<'audio' | 'video'>('audio');
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (streamRef.current) streamRef.current.getTracks().forEach((t) => t.stop());
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, []);

  const wordCount = textContent.trim() ? textContent.trim().split(/\s+/).filter(Boolean).length : 0;
  const isSpeaking =
    assignment.category === 'speaking' ||
    assignment.category === 'presentation' ||
    assignment.category === 'multimedia';

  const canModify =
    !submission?.submittedAt ||
    assignment.allowResubmit ||
    submission.status === 'revision_requested';

  // Auto-save draft periodically when typing writing/transcript
  useEffect(() => {
    if (!canModify) return;
    if (!textContent && !transcript) return;
    const handle = window.setTimeout(async () => {
      try {
        await apiFetch(`/api/submissions/${assignment.id}`, {
          method: 'POST',
          body: JSON.stringify({
            action: 'draft',
            textContent,
            transcript,
            mediaFiles,
            completedLinkIds,
          }),
        });
      } catch {
        // Silent background draft save
      }
    }, 3500);
    return () => window.clearTimeout(handle);
  }, [textContent, transcript]);

  const startRecording = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia(
        recordingMode === 'video' ? { audio: true, video: true } : { audio: true }
      );
      streamRef.current = stream;
      chunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        const mimeType =
          recorder.mimeType || (recordingMode === 'video' ? 'video/webm' : 'audio/webm');
        const blob = new Blob(chunksRef.current, { type: mimeType });
        setRecordedBlob(blob);
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        setPreviewUrl(URL.createObjectURL(blob));
        stream.getTracks().forEach((t) => t.stop());
      };

      recorder.start();
      setIsRecording(true);
      setRecordSeconds(0);
      timerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setError(
        'Microphone or camera permission was denied or unavailable. You can still upload a pre-recorded file below.'
      );
    }
  };

  const stopRecording = () => {
    if (timerRef.current) window.clearInterval(timerRef.current);
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const uploadRecordedClip = async () => {
    if (!recordedBlob) return;
    setUploading(true);
    setError(null);
    try {
      const ext = recordingMode === 'video' ? 'webm' : 'webm';
      const file = new File(
        [recordedBlob],
        `speaking-recording-${Date.now()}.${ext}`,
        { type: recordedBlob.type }
      );
      const uploaded = await uploadFile(file, `${assignment.title} (${recordingMode} recording)`);
      setMediaFiles((prev) => [...prev, uploaded]);
      setRecordedBlob(null);
      setPreviewUrl(null);
      setStatusMessage('Recording attached to your submission. Remember to click Submit Assignment when ready.');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const uploaded = await uploadFile(file, file.name);
      setMediaFiles((prev) => [...prev, uploaded]);
      setStatusMessage(`Attached ${file.name}.`);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSaveOrSubmit = async (action: 'draft' | 'submit') => {
    setSaving(true);
    setError(null);
    setStatusMessage(null);
    try {
      await apiFetch(`/api/submissions/${assignment.id}`, {
        method: 'POST',
        body: JSON.stringify({
          action,
          textContent,
          transcript,
          mediaFiles,
          completedLinkIds,
        }),
      });
      await onRefresh();
      setStatusMessage(
        action === 'submit'
          ? 'Assignment submitted to Ms. Hung!'
          : 'Draft saved.'
      );
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const toggleLinkDone = (id: string) => {
    setCompletedLinkIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={onClose}
            className="text-sm font-semibold text-[#0284C7] hover:underline mb-1.5"
          >
            ← Back to Post-Class Practice
          </button>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#122B56]">{assignment.title}</h2>
          <p className="text-sm text-slate-600 mt-1">
            Category: <span className="capitalize font-medium">{assignment.category}</span> · Due: {formatDateTime(assignment.deadline)} · Status:{' '}
            <span className="font-bold text-[#122B56] capitalize">
              {(submission?.status || 'not_started').replace('_', ' ')}
            </span>
          </p>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-[15px] text-red-700 font-medium">
          {error}
        </div>
      )}
      {statusMessage && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-[15px] font-medium text-emerald-800 flex items-center gap-2.5">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Instructions & Rubric */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-6 space-y-3 shadow-xs">
          <h3 className="font-display text-lg font-bold text-[#122B56]">Instructions</h3>
          <p className="text-base text-slate-700 leading-relaxed whitespace-pre-wrap">
            {assignment.instructions}
          </p>
          {assignment.requirements && (
            <p className="text-sm text-slate-600 pt-3 border-t border-slate-100">
              <strong className="text-[#122B56]">Requirements:</strong> {assignment.requirements}
            </p>
          )}
        </div>

        {assignment.rubric.length > 0 && (
          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3 shadow-xs">
            <h3 className="font-display text-lg font-bold text-[#122B56]">Assessment Rubric</h3>
            <div className="divide-y divide-slate-100">
              {assignment.rubric.map((r) => (
                <div key={r.id} className="py-2.5 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2 text-sm font-bold text-[#122B56]">
                    <span>{r.criterion}</span>
                    <span className="font-mono-tabular text-[#0284C7]">{r.maxPoints} pts</span>
                  </div>
                  <p className="text-sm text-slate-600 mt-1">{r.description}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Supplementary Materials & External Links */}
      {(assignment.supplementaryMaterials.length > 0 || attachedLinks.length > 0) && (
        <div className="space-y-3">
          <h3 className="font-display text-lg font-bold text-[#122B56]">
            Supplementary Materials &amp; Links
          </h3>
          {assignment.supplementaryMaterials.map((m) => (
            <MaterialPreviewCard key={m.id} item={m} />
          ))}
          {attachedLinks.map((lnk) => (
            <ExternalLinkCard
              key={lnk.id}
              link={lnk}
              completed={completedLinkIds.includes(lnk.id)}
              onToggleComplete={() => toggleLinkDone(lnk.id)}
            />
          ))}
        </div>
      )}

      {/* Submission Workspace */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-7 space-y-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h3 className="font-display text-xl font-bold text-[#122B56]">Your Submission</h3>
            <p className="text-sm text-slate-600 mt-0.5">
              {canModify
                ? 'Drafts auto-save as you type. Click Submit Assignment to turn in your work.'
                : 'This assignment has been submitted and locked by the teacher.'}
            </p>
          </div>
          {submission?.versions && submission.versions.length > 0 && (
            <span className="text-sm font-mono-tabular text-slate-600 flex items-center gap-1.5">
              <Clock className="w-4 h-4" />
              <span>
                Versions submitted: {submission.versions.length} (Latest:{' '}
                {formatDateTime(submission.submittedAt)})
              </span>
            </span>
          )}
        </div>

        {/* Speaking Recorder + Uploader */}
        {isSpeaking && canModify && (
          <div className="border border-sky-200 rounded-2xl p-5 bg-sky-50/70 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h4 className="text-base font-bold text-[#122B56]">Record Directly in Browser</h4>
                <p className="text-sm text-slate-700">
                  Capture audio or video, preview playback, and attach it to your submission.
                </p>
              </div>
              <div className="flex items-center gap-1.5 p-1 bg-white border border-slate-200 rounded-xl">
                <button
                  type="button"
                  disabled={isRecording}
                  onClick={() => setRecordingMode('audio')}
                  className={`px-3.5 py-2 text-sm font-semibold rounded-lg ${
                    recordingMode === 'audio' ? 'bg-[#122B56] text-white' : 'text-slate-700'
                  }`}
                >
                  Audio Only
                </button>
                <button
                  type="button"
                  disabled={isRecording}
                  onClick={() => setRecordingMode('video')}
                  className={`px-3.5 py-2 text-sm font-semibold rounded-lg ${
                    recordingMode === 'video' ? 'bg-[#122B56] text-white' : 'text-slate-700'
                  }`}
                >
                  Video + Audio
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {!isRecording ? (
                <button
                  type="button"
                  onClick={startRecording}
                  className="px-5 py-3 text-sm font-semibold text-white bg-[#0284C7] hover:bg-[#0369a1] rounded-xl inline-flex items-center gap-2 shadow-xs"
                >
                  {recordingMode === 'video' ? <Video className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  <span>Start {recordingMode === 'video' ? 'Video' : 'Voice'} Recording</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopRecording}
                  className="px-5 py-3 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 rounded-xl inline-flex items-center gap-2 shadow-xs"
                >
                  <Square className="w-4 h-4" />
                  <span>Stop Recording ({formatTimer(recordSeconds)})</span>
                </button>
              )}

              <label className="px-5 py-3 text-sm font-semibold text-[#122B56] bg-white border border-slate-300 hover:bg-slate-50 rounded-xl inline-flex items-center gap-2 cursor-pointer">
                <Upload className="w-4 h-4 text-[#0284C7]" />
                <span>{uploading ? 'Uploading...' : 'Upload Audio/Video File'}</span>
                <input
                  type="file"
                  accept=".mp3,.wav,.m4a,.ogg,.webm,.mp4,.mov"
                  onChange={handleFileUpload}
                  disabled={uploading}
                  className="hidden"
                />
              </label>
            </div>

            {previewUrl && recordedBlob && (
              <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                <p className="text-sm font-bold text-[#122B56]">
                  Preview Recording ({formatTimer(recordSeconds)})
                </p>
                {recordingMode === 'video' ? (
                  <video controls src={previewUrl} className="w-full max-h-64 rounded-xl bg-slate-950" />
                ) : (
                  <audio controls src={previewUrl} className="w-full" />
                )}
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={uploadRecordedClip}
                    className="px-5 py-2.5 text-sm font-semibold text-white bg-[#122B56] hover:bg-[#1B3E7A] rounded-xl"
                  >
                    {uploading ? 'Attaching...' : 'Attach This Recording'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRecordedBlob(null);
                      setPreviewUrl(null);
                    }}
                    className="px-4 py-2.5 text-sm font-semibold text-slate-600 hover:text-red-600"
                  >
                    Discard
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Speaking Transcript / Outline OR Writing Online Text Editor */}
        {isSpeaking ? (
          <div>
            <label className="block text-sm font-semibold text-slate-800 mb-2">
              Short Description or Speech Transcript (Optional)
            </label>
            <textarea
              rows={5}
              readOnly={!canModify}
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              placeholder="Write your speaking notes, outline, or transcript here..."
              className="w-full px-4 py-3 rounded-xl border border-slate-300 text-base leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
            />
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <label className="text-sm font-semibold text-slate-800">
                Online Writing Editor
              </label>
              <span className="text-sm font-mono-tabular font-semibold text-slate-600">
                Word count: {wordCount} words
              </span>
            </div>
            <textarea
              rows={10}
              readOnly={!canModify}
              value={textContent}
              onChange={(e) => setTextContent(e.target.value)}
              placeholder="Draft your paragraph, essay, or response directly here..."
              className="w-full px-4 py-3.5 rounded-xl border border-slate-300 text-base leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
            />

            {canModify && (
              <div className="flex items-center gap-3">
                <label className="px-4 py-2.5 text-sm font-semibold text-[#122B56] bg-slate-50 border border-slate-300 hover:bg-slate-100 rounded-xl inline-flex items-center gap-2 cursor-pointer">
                  <FileText className="w-4 h-4 text-[#0284C7]" />
                  <span>{uploading ? 'Uploading...' : 'Or Upload PDF / DOC / DOCX'}</span>
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx,.txt,.ppt,.pptx,.jpg,.png"
                    onChange={handleFileUpload}
                    disabled={uploading}
                    className="hidden"
                  />
                </label>
              </div>
            )}
          </div>
        )}

        {/* Attached Media/Document Files */}
        {mediaFiles.length > 0 && (
          <div className="space-y-3">
            <h4 className="text-sm font-semibold text-slate-600">Attached Files</h4>
            {mediaFiles.map((mf) => (
              <MaterialPreviewCard
                key={mf.id}
                item={mf}
                onRemove={
                  canModify
                    ? () => setMediaFiles((prev) => prev.filter((x) => x.id !== mf.id))
                    : undefined
                }
              />
            ))}
          </div>
        )}

        {canModify && (
          <div className="flex flex-wrap items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSaveOrSubmit('draft')}
              className="px-5 py-3 text-sm font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl inline-flex items-center gap-2"
            >
              <Save className="w-4 h-4" />
              <span>Save Draft</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSaveOrSubmit('submit')}
              className="px-6 py-3 text-base font-semibold text-white bg-[#122B56] hover:bg-[#1B3E7A] rounded-xl inline-flex items-center gap-2 shadow-xs"
            >
              <Send className="w-4 h-4 text-[#BAE6FD]" />
              <span>
                {saving
                  ? 'Submitting...'
                  : submission?.submittedAt
                  ? 'Submit Updated Version'
                  : 'Submit Assignment'}
              </span>
            </button>
          </div>
        )}
      </div>

      {/* Released Feedback Section */}
      {submission && (
        <AIFeedbackView
          submission={submission}
          assignment={assignment}
          isTeacher={false}
          onUpdated={onRefresh}
        />
      )}
    </div>
  );
};
