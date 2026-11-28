import { useState, useEffect, useRef, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Send,
  Bot,
  User,
  Trash2,
  Plus,
  Copy,
  Check,
  StopCircle,
  ArrowDown,
  BookOpen,
  History,
  FileText,
  Upload,
  ChevronDown,
  ChevronUp,
  Layers,
} from 'lucide-react';
import { AppShell } from '../components/ui/AppShell';
import { Button } from '../components/ui/Button';
import { getDisplayName, getStoredUser } from '../lib/utils';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const renderMarkdown = (text) => {
  if (!text) return '';

  let html = text
    .replace(/```(\w*)\n([\s\S]*?)```/g, (_, lang, code) => {
      const escaped = code
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
      return `<pre class="chat-code-block"><div class="chat-code-header"><span>${lang || 'code'}</span></div><code>${escaped}</code></pre>`;
    })
    .replace(/`([^`]+)`/g, '<code class="chat-inline-code">$1</code>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/^### (.+)$/gm, '<h4 class="chat-h4">$1</h4>')
    .replace(/^## (.+)$/gm, '<h3 class="chat-h3">$1</h3>')
    .replace(/^# (.+)$/gm, '<h2 class="chat-h2">$1</h2>')
    .replace(/^---$/gm, '<hr class="chat-hr" />')
    .replace(/^[*-] (.+)$/gm, '<li class="chat-li">$1</li>')
    .replace(/^\d+\. (.+)$/gm, '<li class="chat-li-ordered">$1</li>')
    .replace(/\n/g, '<br/>');

  html = html
    .replace(/((?:<li class="chat-li">.*?<\/li><br\/>?)+)/g, '<ul class="chat-ul">$1</ul>')
    .replace(/((?:<li class="chat-li-ordered">.*?<\/li><br\/>?)+)/g, '<ol class="chat-ol">$1</ol>')
    .replace(/<\/li><br\/>/g, '</li>');

  return html;
};

const MessageBubble = ({ message }) => {
  const [copied, setCopied] = useState(false);
  const [showSources, setShowSources] = useState(false);
  const isUser = message.role === 'user';
  const sources = message.sources || [];

  const handleCopy = () => {
    navigator.clipboard.writeText(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      className={`flex gap-3.5 py-5 px-4 sm:px-8 group border-b border-border/50 ${
        isUser ? 'bg-background' : 'bg-secondary/35'
      }`}
    >
      <div
        className={`shrink-0 size-8 rounded-lg flex items-center justify-center text-sm font-bold ${
          isUser ? 'bg-foreground text-background' : 'bg-primary text-primary-foreground'
        }`}
      >
        {isUser ? <User size={15} /> : <Bot size={15} />}
      </div>

      <div className="flex-1 min-w-0 space-y-2">
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {isUser ? 'You' : 'AI Tutor'}
          </span>
          {message.isStreaming && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-primary/15 text-foreground font-mono text-[10px] font-semibold">
              <span className="size-1.5 bg-primary rounded-full animate-pulse" />
              streaming
            </span>
          )}
        </div>

        {isUser ? (
          <p className="text-sm text-foreground leading-relaxed whitespace-pre-wrap">
            {message.content}
          </p>
        ) : (
          <div
            className="chat-markdown text-sm text-foreground leading-relaxed"
            dangerouslySetInnerHTML={{ __html: renderMarkdown(message.content) }}
          />
        )}

        {!isUser && sources.length > 0 && (
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setShowSources((prev) => !prev)}
              className="inline-flex items-center gap-1.5 min-h-[34px] px-2.5 rounded-md border border-border bg-card text-xs font-semibold text-foreground hover:bg-secondary transition-colors cursor-pointer"
            >
              <FileText size={13} className="text-brand-green" />
              <span>
                Sources cited ({sources.length} excerpt{sources.length !== 1 ? 's' : ''})
              </span>
              {showSources ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
            </button>

            {showSources && (
              <div className="mt-2 space-y-2">
                {sources.map((src, i) => (
                  <div
                    key={i}
                    className="rounded-lg border border-border bg-card px-3.5 py-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-mono font-bold text-foreground truncate">
                        {src.fileName ? `${src.fileName} · ` : ''}Page {src.pageNumber}
                      </span>
                      <span className="font-mono text-[11px] text-muted-foreground shrink-0">
                        {Math.round(src.similarity * 100)}% match
                      </span>
                    </div>
                    <p className="text-muted-foreground leading-relaxed">{src.snippet}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {!isUser && !message.isStreaming && message.content && (
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-2.5 rounded-md text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors opacity-100 sm:opacity-0 sm:group-hover:opacity-100 cursor-pointer"
          >
            {copied ? <Check size={12} className="text-success" /> : <Copy size={12} />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        )}
      </div>
    </div>
  );
};

const TypingIndicator = () => (
  <div className="flex gap-3.5 py-5 px-4 sm:px-8 bg-secondary/35">
    <div className="shrink-0 size-8 rounded-lg bg-primary text-primary-foreground flex items-center justify-center">
      <Bot size={15} />
    </div>
    <div className="flex items-center gap-1.5 pt-2">
      <span className="size-2 bg-primary/70 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
      <span className="size-2 bg-primary/70 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
      <span className="size-2 bg-primary/70 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
    </div>
  </div>
);

const smartSuggestions = [
  { tag: 'ACTIVITY', text: 'How did I perform on my recent quiz and what did I miss?' },
  { tag: 'PROJECT', text: 'Explain the architecture and features of this Personal AI Tutor project' },
  { tag: 'PDF', text: 'Summarize the key concepts from my uploaded PDFs' },
  { tag: 'PLAN', text: 'Build a revision plan based on my weak topics' },
];

const strictPdfSuggestions = [
  { tag: 'SUMMARY', text: 'Summarize the main concepts covered in the selected PDF(s)' },
  { tag: 'TERMS', text: 'List key definitions with page citations from the PDF(s)' },
  { tag: 'QUIZ', text: 'Create 5 practice questions strictly from the uploaded PDF(s)' },
  { tag: 'EXPLAIN', text: 'Explain the main algorithm or topic described in the PDF(s)' },
];

const Chatbot = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [userName] = useState(() => getDisplayName(getStoredUser()));
  const [sessions, setSessions] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [selectedDocId, setSelectedDocId] = useState('all');
  const [ragMode, setRagMode] = useState('hybrid');
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [indexingProject, setIndexingProject] = useState(false);
  const [uploadNotice, setUploadNotice] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [activeSessionId, setActiveSessionId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputValue, setInputValue] = useState('');
  const [mode, setMode] = useState('direct');
  const [isStreaming, setIsStreaming] = useState(false);
  const [showScrollBtn, setShowScrollBtn] = useState(false);

  const messagesEndRef = useRef(null);
  const messagesContainerRef = useRef(null);
  const inputRef = useRef(null);
  const fileInputRef = useRef(null);
  const abortControllerRef = useRef(null);
  const consumedPromptRef = useRef(false);

  const selectedDoc =
    selectedDocId && selectedDocId !== 'all'
      ? documents.find((d) => d.id === selectedDocId) || null
      : null;

  const activeSuggestions =
    ragMode === 'strict_pdf' ? strictPdfSuggestions : smartSuggestions;

  const loadSidebarData = useCallback(async () => {
    const token = localStorage.getItem('token');
    if (!token) return;
    try {
      const [sessRes, docRes] = await Promise.all([
        fetch(`${API_URL}/api/chatbot/sessions`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${API_URL}/api/rag/documents`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);
      if (sessRes.ok) {
        const sData = await sessRes.json();
        setSessions(sData.sessions || []);
      }
      if (docRes.ok) {
        const dData = await docRes.json();
        setDocuments(dData.documents || []);
      }
    } catch {
      // ignore initial sidebar fetch errors
    }
  }, []);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const userdata = localStorage.getItem('user');
    if (!token || !userdata) {
      navigate('/login');
      return;
    }
    loadSidebarData();
  }, [loadSidebarData, navigate]);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  const handleScroll = useCallback(() => {
    const container = messagesContainerRef.current;
    if (!container) return;
    const isNearBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight < 120;
    setShowScrollBtn(!isNearBottom);
  }, []);

  const handlePdfUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    setUploadError('');
    setUploadNotice('');
    setUploadingPdf(true);

    try {
      const token = localStorage.getItem('token');
      const formData = new FormData();
      files.forEach((f) => formData.append('files', f));

      const res = await fetch(`${API_URL}/api/rag/upload`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        setUploadError(data.error || 'Failed to index PDF(s)');
        return;
      }

      const added = data.documents || (data.document ? [data.document] : []);
      setDocuments((prev) => [...added, ...prev]);
      setSelectedDocId(added.length === 1 ? added[0].id : 'all');
      setUploadNotice(
        `Indexed ${added.length} PDF(s).${
          data.errors?.length ? ` (${data.errors.length} skipped)` : ''
        }`
      );
    } catch (err) {
      setUploadError(err.message || 'Network error uploading PDF(s)');
    } finally {
      setUploadingPdf(false);
    }
  };

  const handleIndexProjectDocs = async () => {
    setUploadError('');
    setUploadNotice('');
    setIndexingProject(true);

    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_URL}/api/rag/index-project`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        setUploadError(data.error || 'Failed to index project documentation');
        return;
      }

      await loadSidebarData();
      setSelectedDocId('all');
      setUploadNotice('Project guide indexed into RAG!');
    } catch (err) {
      setUploadError(err.message || 'Failed to index project docs');
    } finally {
      setIndexingProject(false);
    }
  };

  const handleDeleteDocument = async (e, docId) => {
    e.stopPropagation();
    const token = localStorage.getItem('token');
    try {
      await fetch(`${API_URL}/api/rag/documents/${docId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      setDocuments((prev) => prev.filter((d) => d.id !== docId));
      if (selectedDocId === docId) {
        setSelectedDocId('all');
      }
    } catch {
      // ignore
    }
  };

  const handleSelectSession = async (sessionId) => {
    if (isStreaming) return;
    const token = localStorage.getItem('token');
    try {
      const res = await fetch(`${API_URL}/api/chatbot/sessions/${sessionId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setActiveSessionId(sessionId);
        if (data.session?.document_id) {
          setSelectedDocId(data.session.document_id);
        }
        setMessages(
          (data.messages || []).map((m) => ({
            role: m.role,
            content: m.content,
            isStreaming: false,
          }))
        );
      }
    } catch {
      // ignore
    }
  };

  const handleDeleteSession = async (e, sessionId) => {
    e.stopPropagation();
    const token = localStorage.getItem('token');
    try {
      await fetch(`${API_URL}/api/chatbot/sessions/${sessionId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      if (activeSessionId === sessionId) {
        setActiveSessionId(null);
        setMessages([]);
      }
    } catch {
      // ignore
    }
  };

  const sendMessage = useCallback(
    async (content, forcedNewSession = false) => {
      if (!content.trim() || isStreaming) return;

      const baseMessages = forcedNewSession ? [] : messages;
      const targetSessionId = forcedNewSession ? null : activeSessionId;

      const userMessage = { role: 'user', content: content.trim() };
      const updatedMessages = [...baseMessages, userMessage];
      setMessages(updatedMessages);
      setInputValue('');
      setIsStreaming(true);

      const assistantMessage = {
        role: 'assistant',
        content: '',
        isStreaming: true,
        sources: [],
      };
      setMessages([...updatedMessages, assistantMessage]);

      try {
        abortControllerRef.current = new AbortController();
        const token = localStorage.getItem('token');

        const response = await fetch(`${API_URL}/api/chatbot/message`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            sessionId: targetSessionId,
            documentId: ragMode === 'general' ? null : selectedDocId,
            ragMode,
            mode,
            messages: updatedMessages.map((m) => ({ role: m.role, content: m.content })),
          }),
          signal: abortControllerRef.current.signal,
        });

        if (response.status === 401 || response.status === 403) {
          navigate('/login');
          return;
        }

        if (!response.ok) {
          throw new Error(`Server error: ${response.status}`);
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let accumulated = '';
        let retrievedSources = [];
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop();

          for (const line of lines) {
            if (line.startsWith('data: ')) {
              const data = line.slice(6).trim();
              if (data === '[DONE]') continue;
              try {
                const parsed = JSON.parse(data);
                if (parsed.sessionId) {
                  setActiveSessionId(parsed.sessionId);
                }
                if (parsed.sources) {
                  retrievedSources = parsed.sources;
                  setMessages((prev) => {
                    const copy = [...prev];
                    copy[copy.length - 1] = {
                      ...copy[copy.length - 1],
                      sources: retrievedSources,
                    };
                    return copy;
                  });
                }
                if (parsed.text) {
                  accumulated += parsed.text;
                  setMessages((prev) => {
                    const copy = [...prev];
                    copy[copy.length - 1] = {
                      role: 'assistant',
                      content: accumulated,
                      isStreaming: true,
                      sources: retrievedSources,
                    };
                    return copy;
                  });
                }
                if (parsed.error) {
                  accumulated += `\n\nError: ${parsed.error}`;
                }
              } catch {
                // ignore malformed chunk
              }
            }
          }
        }

        setMessages((prev) => {
          const copy = [...prev];
          copy[copy.length - 1] = {
            role: 'assistant',
            content:
              accumulated || 'Sorry, I could not generate a response. Please try again.',
            isStreaming: false,
            sources: retrievedSources,
          };
          return copy;
        });

        loadSidebarData();
      } catch (err) {
        if (err.name === 'AbortError') {
          setMessages((prev) => {
            const copy = [...prev];
            copy[copy.length - 1] = {
              ...copy[copy.length - 1],
              isStreaming: false,
              content: copy[copy.length - 1].content + '\n\n*(response stopped)*',
            };
            return copy;
          });
        } else {
          setMessages((prev) => {
            const copy = [...prev];
            copy[copy.length - 1] = {
              role: 'assistant',
              content: `Something went wrong: ${err.message}. Please try again.`,
              isStreaming: false,
              sources: [],
            };
            return copy;
          });
        }
      } finally {
        setIsStreaming(false);
        abortControllerRef.current = null;
        inputRef.current?.focus();
      }
    },
    [activeSessionId, isStreaming, loadSidebarData, messages, mode, navigate, ragMode, selectedDocId]
  );

  useEffect(() => {
    const initialPrompt = location.state?.prompt;
    if (initialPrompt && !consumedPromptRef.current) {
      consumedPromptRef.current = true;
      sendMessage(initialPrompt, true);
    }
  }, [location.state, sendMessage]);

  const handleSubmit = (e) => {
    e.preventDefault();
    sendMessage(inputValue);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage(inputValue);
    }
  };

  const handleStop = () => {
    abortControllerRef.current?.abort();
  };

  const handleNewChat = () => {
    setActiveSessionId(null);
    setMessages([]);
    setInputValue('');
    inputRef.current?.focus();
  };

  const isEmpty = messages.length === 0;

  return (
    <AppShell userName={userName} fullHeight mainClassName="flex flex-col overflow-hidden">
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        multiple
        className="sr-only"
        onChange={handlePdfUpload}
      />

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-[310px_1fr] overflow-hidden">
        {/* Left Sidebar: Multi-PDF RAG Library + Project Indexer + Threads */}
        <aside className="hidden lg:flex flex-col border-r border-border bg-card/60 p-4 overflow-y-auto">
          <div className="mb-5 pb-4 border-b border-border space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
                PDF Sources ({documents.length})
              </span>
              <Button
                variant="primary"
                size="sm"
                disabled={uploadingPdf}
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload size={13} />
                {uploadingPdf ? 'Indexing...' : 'Upload PDFs'}
              </Button>
            </div>

            <Button
              variant="outline"
              size="sm"
              className="w-full"
              disabled={indexingProject}
              onClick={handleIndexProjectDocs}
            >
              <Layers size={13} className="text-brand-blue" />
              {indexingProject ? 'Indexing Project Docs...' : 'Index Project Docs (README)'}
            </Button>

            {uploadNotice && (
              <p className="rounded-lg border border-brand-green/40 bg-brand-green/15 px-3 py-1.5 text-xs font-medium text-foreground">
                {uploadNotice}
              </p>
            )}

            {uploadError && (
              <div
                role="alert"
                className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
              >
                {uploadError}
              </div>
            )}

            {documents.length === 0 ? (
              <p className="text-xs text-muted-foreground leading-relaxed">
                Upload up to 15 PDFs at once (50 MB each) or index the Project Guide above.
              </p>
            ) : (
              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                {/* Search across ALL PDFs */}
                <button
                  type="button"
                  onClick={() => setSelectedDocId('all')}
                  className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg border text-xs text-left transition-colors cursor-pointer ${
                    selectedDocId === 'all'
                      ? 'border-brand-green bg-brand-green/15 text-foreground font-semibold'
                      : 'border-border bg-background text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Layers size={14} className="text-brand-green shrink-0" />
                  <span className="truncate">All Knowledge PDFs ({documents.length})</span>
                </button>

                {documents.map((doc) => {
                  const isActive = selectedDocId === doc.id;
                  return (
                    <div
                      key={doc.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => setSelectedDocId(doc.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedDocId(doc.id);
                        }
                      }}
                      className={`group flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-xs transition-colors cursor-pointer ${
                        isActive
                          ? 'border-brand-green bg-brand-green/15 text-foreground font-semibold'
                          : 'border-border bg-background text-muted-foreground hover:text-foreground hover:bg-secondary/60'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <FileText
                          size={14}
                          className={isActive ? 'text-brand-green shrink-0' : 'shrink-0'}
                        />
                        <div className="min-w-0">
                          <p className="truncate text-foreground">{doc.file_name}</p>
                          <p className="font-mono text-[10px] text-muted-foreground">
                            {doc.page_count} pg · {doc.chunk_count} chunks
                            {doc.is_system ? ' · Built-in' : ''}
                          </p>
                        </div>
                      </div>

                      {!doc.is_system && (
                        <button
                          type="button"
                          aria-label={`Delete PDF ${doc.file_name}`}
                          onClick={(e) => handleDeleteDocument(e, doc.id)}
                          className="opacity-0 group-hover:opacity-100 p-1 text-muted-foreground hover:text-destructive cursor-pointer shrink-0"
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Saved Conversations */}
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
              <History size={12} />
              Recent Threads
            </span>
            <Button variant="outline" size="sm" onClick={handleNewChat}>
              <Plus size={14} />
              New
            </Button>
          </div>

          {sessions.length > 0 && (
            <div className="mb-5 space-y-1 max-h-40 overflow-y-auto pr-1">
              {sessions.map((s) => (
                <div
                  key={s.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => handleSelectSession(s.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleSelectSession(s.id);
                    }
                  }}
                  className={`group flex items-center justify-between gap-2 px-3 min-h-[38px] rounded-lg text-xs transition-colors cursor-pointer ${
                    activeSessionId === s.id
                      ? 'bg-secondary text-foreground font-semibold'
                      : 'text-muted-foreground hover:bg-secondary/60 hover:text-foreground'
                  }`}
                >
                  <span className="truncate">{s.title}</span>
                  <button
                    type="button"
                    aria-label={`Delete conversation ${s.title}`}
                    onClick={(e) => handleDeleteSession(e, s.id)}
                    className="opacity-0 group-hover:opacity-100 p-1 text-muted-foreground hover:text-destructive cursor-pointer"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
            </div>
          )}

          <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground px-1 mb-2">
            {ragMode === 'strict_pdf' ? 'PDF Prompts' : 'Quick Starters'}
          </p>
          <div className="space-y-2 flex-1">
            {activeSuggestions.map((s, idx) => {
              const dotClass = ['bg-brand-orange', 'bg-brand-blue', 'bg-brand-green'][idx % 3];
              return (
                <button
                  key={s.text}
                  type="button"
                  disabled={isStreaming}
                  onClick={() => sendMessage(s.text)}
                  className="w-full text-left p-3 rounded-lg border border-border bg-background hover:border-primary/45 hover:bg-secondary/50 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-widest text-foreground mb-1">
                    <span className={`size-1.5 rounded-full ${dotClass}`} aria-hidden="true" />
                    {s.tag}
                  </span>
                  <span className="text-xs font-medium text-foreground leading-snug block">
                    {s.text}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="pt-4 mt-4 border-t border-border">
            <button
              type="button"
              onClick={() => navigate('/topics')}
              className="w-full flex items-center gap-2 min-h-[44px] px-3 rounded-lg text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors cursor-pointer"
            >
              <BookOpen size={15} className="text-primary" />
              Back to CS Quizzes
            </button>
          </div>
        </aside>

        {/* Right Conversation Stream */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Knowledge Mode Bar */}
          <div className="border-b border-border bg-card/75 px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <div
                className="inline-flex rounded-lg border border-border bg-background p-0.5"
                role="group"
                aria-label="Knowledge mode"
              >
                {[
                  { id: 'hybrid', label: 'Smart (PDFs + Activity)' },
                  { id: 'strict_pdf', label: 'Strict PDF Only' },
                  { id: 'general', label: 'CS & Quiz Tutor' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setRagMode(opt.id)}
                    className={`min-h-[32px] px-2.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                      ragMode === opt.id
                        ? 'bg-foreground text-background'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {ragMode !== 'general' && documents.length > 0 && (
                <span className="font-mono text-[11px] text-muted-foreground hidden sm:inline">
                  Scope: {selectedDoc ? selectedDoc.file_name : `All (${documents.length})`}
                </span>
              )}
            </div>

            {/* Mobile PDF Controls */}
            <div className="flex lg:hidden items-center gap-2">
              {documents.length > 0 && (
                <select
                  aria-label="Select PDF source"
                  value={selectedDocId || 'all'}
                  onChange={(e) =>
                    setSelectedDocId(
                      e.target.value === 'all' ? 'all' : Number(e.target.value)
                    )
                  }
                  className="h-9 rounded-lg border border-border bg-background px-2 text-xs text-foreground max-w-36"
                >
                  <option value="all">All PDFs ({documents.length})</option>
                  {documents.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.file_name}
                    </option>
                  ))}
                </select>
              )}
              <Button
                variant="outline"
                size="sm"
                disabled={uploadingPdf}
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload size={13} />
                {uploadingPdf ? '...' : 'PDFs'}
              </Button>
            </div>
          </div>

          {uploadError && (
            <div className="lg:hidden px-4 py-2 bg-destructive/10 border-b border-destructive/25 text-xs text-destructive">
              {uploadError}
            </div>
          )}

          {isEmpty ? (
            <div className="flex-1 flex flex-col items-center justify-center px-4 sm:px-6 py-10 overflow-y-auto">
              <div className="size-14 rounded-2xl bg-card border border-border flex items-center justify-center mb-5 text-primary">
                {ragMode === 'strict_pdf' ? <FileText size={26} /> : <Bot size={26} />}
              </div>

              <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-foreground mb-2 text-center">
                {ragMode === 'strict_pdf'
                  ? `Strict PDF Mode${selectedDoc ? `: ${selectedDoc.file_name}` : ''}`
                  : 'Unified AI Study & Project Tutor'}
              </h1>
              <p className="text-muted-foreground text-sm max-w-lg text-center leading-relaxed mb-7">
                {ragMode === 'strict_pdf'
                  ? 'Every answer is generated strictly from your uploaded PDF(s) with page citations.'
                  : 'Ask anything about your recent quizzes & missed questions OR ask about your uploaded PDFs and project docs.'}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-2xl w-full lg:hidden">
                {activeSuggestions.map((s) => (
                  <button
                    key={s.text}
                    type="button"
                    onClick={() => sendMessage(s.text)}
                    className="text-left p-4 rounded-xl bg-card border border-border hover:border-primary/45 transition-colors cursor-pointer"
                  >
                    <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-primary block mb-1">
                      {s.tag}
                    </span>
                    <span className="text-sm font-medium text-foreground leading-snug">
                      {s.text}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div
              ref={messagesContainerRef}
              onScroll={handleScroll}
              className="flex-1 overflow-y-auto relative"
            >
              <div className="max-w-3xl mx-auto">
                {messages.map((msg, i) => (
                  <MessageBubble key={i} message={msg} />
                ))}
                {isStreaming && messages[messages.length - 1]?.content === '' && (
                  <TypingIndicator />
                )}
                <div ref={messagesEndRef} />
              </div>

              {showScrollBtn && (
                <button
                  type="button"
                  aria-label="Scroll to latest message"
                  onClick={scrollToBottom}
                  className="fixed bottom-28 right-8 size-11 rounded-full bg-card border border-border flex items-center justify-center hover:bg-secondary transition-colors shadow-md z-30 cursor-pointer"
                >
                  <ArrowDown size={16} className="text-foreground" />
                </button>
              )}
            </div>
          )}

          {/* Composer */}
          <div className="border-t border-border bg-card/90 backdrop-blur-md px-4 py-3">
            <div className="max-w-3xl mx-auto">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleNewChat}
                    className="inline-flex items-center gap-1.5 min-h-[36px] px-2.5 rounded-md text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors cursor-pointer"
                  >
                    <Plus size={14} /> New Chat
                  </button>

                  <div
                    className="inline-flex rounded-lg border border-border bg-background p-0.5"
                    role="group"
                    aria-label="Tutoring style"
                  >
                    {[
                      { id: 'direct', label: 'Direct Answer' },
                      { id: 'socratic', label: 'Socratic Coach' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setMode(opt.id)}
                        className={`min-h-[30px] px-2.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                          mode === opt.id
                            ? 'bg-primary text-primary-foreground'
                            : 'text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {messages.length > 0 && (
                  <button
                    type="button"
                    onClick={handleNewChat}
                    className="inline-flex items-center gap-1.5 min-h-[36px] px-2.5 rounded-md text-xs font-medium text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors cursor-pointer"
                  >
                    <Trash2 size={13} /> Clear View
                  </button>
                )}
              </div>

              <form onSubmit={handleSubmit}>
                <div className="flex items-end gap-2 rounded-xl bg-background border border-border focus-within:border-primary/60 focus-within:ring-2 focus-within:ring-ring/20 transition-all p-2">
                  <label htmlFor="chatbot-input" className="sr-only">
                    Message AI Tutor
                  </label>
                  <textarea
                    id="chatbot-input"
                    ref={inputRef}
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder={
                      ragMode === 'strict_pdf'
                        ? 'Ask a question strictly answered from your uploaded PDF(s)...'
                        : 'Ask about your recent quizzes, missed questions, or uploaded PDFs...'
                    }
                    rows={1}
                    className="flex-1 resize-none bg-transparent text-base sm:text-sm text-foreground placeholder:text-muted-foreground outline-none px-2.5 py-2 max-h-40 overflow-y-auto leading-relaxed"
                    style={{ minHeight: '44px' }}
                    disabled={isStreaming}
                  />

                  {isStreaming ? (
                    <Button
                      type="button"
                      variant="destructive"
                      size="icon"
                      aria-label="Stop generating"
                      onClick={handleStop}
                    >
                      <StopCircle size={17} />
                    </Button>
                  ) : (
                    <Button
                      type="submit"
                      variant="primary"
                      size="icon"
                      aria-label="Send message"
                      disabled={!inputValue.trim()}
                    >
                      <Send size={15} />
                    </Button>
                  )}
                </div>
              </form>

              <p className="font-mono text-[10px] text-muted-foreground text-center mt-2">
                {ragMode === 'strict_pdf'
                  ? 'Strict PDF Mode: Responses come exclusively from retrieved PDF pages.'
                  : 'Smart Mode: Grounded in both your live quiz activity and uploaded PDFs.'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
};

export default Chatbot;
