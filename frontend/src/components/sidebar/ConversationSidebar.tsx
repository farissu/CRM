import React, { useState, useEffect, useRef, useCallback } from 'react';
import { differenceInCalendarDays, format, isToday, isYesterday } from 'date-fns';
import { id as localeId } from 'date-fns/locale';
import type { Agent, Conversation, ConversationLabelCounts, ConversationStatusCounts, Label } from '@/types';
import type { ConversationFilter, ConversationViewMode } from '@/hooks/useConversations';
import clsx from 'clsx';
import { Check, Search, Tag, X } from 'lucide-react';
import { labelApi } from '@/lib/api';
import { isAwaitingReply } from '@/lib/waiting';
import Avatar from '@/components/ui/Avatar';
import WaitingStamp from '@/components/ui/WaitingStamp';
import AgentProfileBar from './AgentProfileBar';
import ChannelIcon from '../common/ChannelIcon';

interface ConversationSidebarProps {
  conversations: Conversation[];
  statusCounts: ConversationStatusCounts;
  labelCounts: ConversationLabelCounts;
  statusFilter: ConversationFilter;
  onStatusFilterChange: (filter: ConversationFilter) => void;
  viewMode: ConversationViewMode;
  onViewModeChange: (mode: ConversationViewMode) => void;
  activeLabelTab: string;
  onActiveLabelTabChange: (labelTab: string) => void;
  searchQuery: string;
  onSearchQueryChange: (query: string) => void;
  searchResults: Conversation[] | null;
  searching: boolean;
  searchError: string | null;
  activeConversationId?: string;
  onSelectConversation: (conversation: Conversation) => void;
  loading?: boolean;
  hasMore?: boolean;
  loadingMore?: boolean;
  onLoadMore?: () => void;
  agent?: Agent;
}

export default function ConversationSidebar({
  conversations,
  statusCounts,
  labelCounts,
  statusFilter,
  onStatusFilterChange,
  viewMode,
  onViewModeChange,
  activeLabelTab,
  onActiveLabelTabChange,
  searchQuery,
  onSearchQueryChange,
  searchResults,
  searching,
  searchError,
  activeConversationId,
  onSelectConversation,
  loading,
  hasMore,
  loadingMore,
  onLoadMore,
  agent,
}: ConversationSidebarProps) {
  const [showSearch, setShowSearch] = useState(false);
  const [labels, setLabels] = useState<Label[]>([]);
  const [selectedLabelId, setSelectedLabelId] = useState<string | null>(null);
  const [showLabelDropdown, setShowLabelDropdown] = useState(false);

  // Load labels
  useEffect(() => {
    const loadLabels = async () => {
      try {
        const response = await labelApi.getLabels();
        setLabels(response.labels);
      } catch (error) {
        console.error('Failed to load labels:', error);
      }
    };
    loadLabels();
  }, []);

  // Clear search when closing search box
  useEffect(() => {
    if (!showSearch) {
      onSearchQueryChange('');
    }
    // Only reacts to the box being closed, not to identity changes of the callback.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showSearch]);

  // Infinite scroll: observe a sentinel at the bottom of the list instead of
  // listening to scroll events, so no work happens until the sentinel is near view.
  const listContainerRef = useRef<HTMLDivElement>(null);
  const sentinelObserverRef = useRef<IntersectionObserver | null>(null);

  // A callback ref (not a useEffect keyed on "what changed") because the sentinel <div>
  // gets torn down and recreated as a brand new DOM node for many reasons — switching
  // view mode/label tab, but also just the loading spinner briefly replacing the whole
  // list on any status-filter switch (stale rows filtered by the new tab look empty for
  // one render). A useEffect has to know every one of those triggers up front to
  // re-observe; guessing that list is exactly how this broke before. A callback ref
  // fires on every real attach/detach regardless of *why*, so it can't go stale.
  const sentinelCallbackRef = useCallback((node: HTMLDivElement | null) => {
    sentinelObserverRef.current?.disconnect();
    sentinelObserverRef.current = null;

    const root = listContainerRef.current;
    if (!node || !root || !onLoadMore || !hasMore) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          onLoadMore();
        }
      },
      { root, rootMargin: '200px' }
    );

    observer.observe(node);
    sentinelObserverRef.current = observer;
  }, [onLoadMore, hasMore]);

  // Switching tabs/view/labels re-scopes the list to a different set of rows; jump
  // back to the top so the user doesn't land mid-list (or at the bottom of a shorter
  // tab) and think the list "can't scroll" or wasn't reloaded.
  useEffect(() => {
    if (listContainerRef.current) listContainerRef.current.scrollTop = 0;
  }, [statusFilter, viewMode, activeLabelTab, searchQuery]);

  const isSearchActive = !!searchQuery.trim();

  // While searching, the candidate pool is the server-side search result set (spans
  // ALL conversations, not just the currently-loaded page). Each match is reconciled
  // against the live `conversations` state when present, so an already-loaded search
  // hit keeps reflecting real-time socket updates (new messages, resolves, etc.)
  // instead of showing the static snapshot from when the search ran.
  const basePool = isSearchActive
    ? (() => {
        const liveById = new Map(conversations.map(c => [c.id, c]));
        return (searchResults ?? []).map(match => liveById.get(match.id) ?? match);
      })()
    : conversations;

  // `conversations` is already fetched server-side scoped to the active tab; this is
  // just a safety net so an optimistic local mutation (e.g. resolving a conversation
  // while on the Served tab) disappears from view immediately instead of lingering
  // until the next refetch reconciles it.
  const filteredConversations = basePool.filter(conv => {
    if (statusFilter === 'served' && conv.status !== 'OPEN') return false;
    if (statusFilter === 'unread' && (conv.unreadCount === 0 || conv.status !== 'OPEN')) return false;
    if (statusFilter === 'awaiting_reply' && (conv.lastMessageDirection !== 'INBOUND' || conv.status !== 'OPEN')) return false;
    if (statusFilter === 'resolved' && conv.status !== 'RESOLVED') return false;

    if (selectedLabelId) {
      const hasLabel = conv.contact.labels?.some(label => label.id === selectedLabelId);
      if (!hasLabel) return false;
    }

    return true;
  });

  // Per-label view: only served (OPEN) conversations, grouped by label
  const servedForLabelView = basePool.filter(c => c.status === 'OPEN');
  const conversationsByLabel = labels.map(label => ({
    label,
    conversations: servedForLabelView.filter(c => c.contact.labels?.some(l => l.id === label.id)),
  }));
  const labelGroupsWithConversations = conversationsByLabel.filter(group => group.conversations.length > 0);
  const unlabeledConversations = servedForLabelView.filter(
    c => !c.contact.labels || c.contact.labels.length === 0
  );
  const activeLabelConversations = activeLabelTab === 'all'
    ? servedForLabelView
    : activeLabelTab === 'unlabeled'
      ? unlabeledConversations
      : conversationsByLabel.find(group => group.label.id === activeLabelTab)?.conversations ?? [];

  // The inline "loading" indicator replace whichever body the active view actually
  // renders, so base the emptiness check on that view: Normal uses the status-filtered
  // pool, Per Label's "All" uses the grouped pool, and a specific label sub-tab uses
  // its own conversation array. Using only `filteredConversations` would wrongly gate
  // the spinner in Per Label (it's a Normal-view concept) and hide/show it at the wrong
  // time.
  const listEmpty = viewMode === 'normal'
    ? filteredConversations.length === 0
    : activeLabelTab === 'all'
      ? servedForLabelView.length === 0
      : activeLabelConversations.length === 0;

  // Search results aren't paginated (server returns up to SEARCH_RESULT_LIMIT matches
  // in one shot), so the "load more" sentinel — which drives the *unfiltered* list's
  // cursor — is meaningless while a search is active.
  const loadMoreFooter = isSearchActive ? null : (
    <>
      {hasMore && <div ref={sentinelCallbackRef} className="h-1" />}
      {loadingMore && <ListSpinner />}
    </>
  );

  return (
    <div className="w-full md:w-96 bg-white border-r border-line flex flex-col h-full">
      {/* Header */}
      <div className="bg-white border-b border-line px-4 pt-4 pb-3">
        <div className="flex items-center justify-between h-9">
          <h2 className="text-xl font-medium text-ink leading-7">Percakapan</h2>
          <div className="flex items-center gap-1">
            {/* Label Filter Button */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowLabelDropdown(!showLabelDropdown)}
                aria-label="Filter label"
                aria-expanded={showLabelDropdown}
                className={clsx(
                  HEADER_ICON_BUTTON,
                  showLabelDropdown || selectedLabelId ? 'bg-surface-raised text-ink' : 'text-ink-3 hover:bg-surface-raised hover:text-ink'
                )}
              >
                <Tag className="w-[18px] h-[18px]" strokeWidth={1.5} />
                {selectedLabelId && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-accent rounded-full ring-2 ring-white" aria-hidden />
                )}
              </button>

              {/* Label Dropdown */}
              {showLabelDropdown && (
                <>
                  {/* Backdrop */}
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setShowLabelDropdown(false)}
                  />
                  {/* Dropdown Content */}
                  <div className="absolute right-0 top-full mt-2 w-64 bg-white rounded-xl shadow-float border border-line z-50 overflow-hidden p-1">
                    <p className="px-3 pt-2 pb-1 text-xs font-medium text-ink-3">Filter label</p>
                    <div className="max-h-80 overflow-y-auto">
                      <LabelFilterOption
                        name="Semua label"
                        selected={!selectedLabelId}
                        onClick={() => {
                          setSelectedLabelId(null);
                          setShowLabelDropdown(false);
                        }}
                      />

                      {labels.length === 0 ? (
                        <div className="px-3 py-6 text-center text-sm text-ink-3">
                          <p>Belum ada label</p>
                          <p>Buat label di Pengaturan</p>
                        </div>
                      ) : (
                        labels.map((label) => (
                          <LabelFilterOption
                            key={label.id}
                            name={label.name}
                            color={label.color}
                            selected={selectedLabelId === label.id}
                            onClick={() => {
                              setSelectedLabelId(label.id);
                              setShowLabelDropdown(false);
                            }}
                          />
                        ))
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Search Button (desktop: click to expand search field) */}
            <button
              type="button"
              onClick={() => setShowSearch(!showSearch)}
              aria-label="Cari"
              aria-expanded={showSearch}
              className={clsx(
                HEADER_ICON_BUTTON,
                'hidden md:flex',
                showSearch ? 'bg-surface-raised text-ink' : 'text-ink-3 hover:bg-surface-raised hover:text-ink'
              )}
            >
              <Search className="w-[18px] h-[18px]" strokeWidth={1.5} />
            </button>
          </div>
        </div>

        {/* Search Input (mobile: always visible, WhatsApp-style) */}
        <div className="md:hidden mt-3">
          <SearchField value={searchQuery} onChange={onSearchQueryChange} />
        </div>

        {/* Search Input (desktop: toggled by the search button above) */}
        {showSearch && (
          <div className="hidden md:block mt-3">
            <SearchField value={searchQuery} onChange={onSearchQueryChange} autoFocus />
          </div>
        )}
      </div>

      {/* Agent Profile + Online/Offline Toggle */}
      {agent && <AgentProfileBar agent={agent} />}

      {/* View Mode Switch */}
      <div className="px-4 pt-3">
        <div className="p-0.5 bg-surface-raised rounded-lg flex" role="tablist" aria-label="Tampilan">
          <ViewModeButton label="Normal" active={viewMode === 'normal'} onClick={() => onViewModeChange('normal')} />
          <ViewModeButton label="Per label" active={viewMode === 'label'} onClick={() => onViewModeChange('label')} />
        </div>
      </div>

      {/* Filter Tabs */}
      {viewMode === 'normal' ? (
        <div className="border-b border-line flex px-2 mt-2" role="tablist" aria-label="Status percakapan">
          <FilterTab
            label="Terbuka"
            count={statusCounts.served}
            active={statusFilter === 'served'}
            onClick={() => onStatusFilterChange('served')}
          />
          <FilterTab
            label="Belum dibaca"
            count={statusCounts.unread}
            active={statusFilter === 'unread'}
            onClick={() => onStatusFilterChange('unread')}
          />
          <FilterTab
            label="Belum dibalas"
            count={statusCounts.awaitingReply}
            active={statusFilter === 'awaiting_reply'}
            onClick={() => onStatusFilterChange('awaiting_reply')}
          />
          <FilterTab
            label="Selesai"
            count={statusCounts.resolved}
            active={statusFilter === 'resolved'}
            onClick={() => onStatusFilterChange('resolved')}
          />
          <FilterTab
            label="Semua"
            count={statusCounts.all}
            active={statusFilter === 'all'}
            onClick={() => onStatusFilterChange('all')}
          />
        </div>
      ) : (
        <div className="border-b border-line px-4 py-2 mt-1 flex gap-1 overflow-x-auto">
          <LabelTab
            name="Semua"
            count={statusCounts.served}
            active={activeLabelTab === 'all'}
            onClick={() => onActiveLabelTabChange('all')}
          />
          {labels.map((label) => (
            <LabelTab
              key={label.id}
              name={label.name}
              color={label.color}
              count={labelCounts.byLabel[label.id] ?? 0}
              active={activeLabelTab === label.id}
              onClick={() => onActiveLabelTabChange(label.id)}
            />
          ))}
          {labelCounts.unlabeled > 0 && (
            <LabelTab
              name="Tanpa label"
              count={labelCounts.unlabeled}
              active={activeLabelTab === 'unlabeled'}
              onClick={() => onActiveLabelTabChange('unlabeled')}
            />
          )}
        </div>
      )}

      {/* Conversation List */}
      <div ref={listContainerRef} className="flex-1 min-h-0 overflow-y-auto bg-white">
        {loading && !isSearchActive && listEmpty ? (
          <ListSpinner />
        ) : isSearchActive && searching ? (
          <ListSpinner />
        ) : isSearchActive && searchError ? (
          <div className="p-8 text-center text-red-600 text-sm">{searchError}</div>
        ) : viewMode === 'normal' ? (
          filteredConversations.length === 0 ? (
            <EmptyListState statusFilter={statusFilter} searching={isSearchActive} />
          ) : (
            <>
              {filteredConversations.map((conversation) => (
                <ConversationItem
                  key={conversation.id}
                  conversation={conversation}
                  isActive={conversation.id === activeConversationId}
                  onClick={() => onSelectConversation(conversation)}
                />
              ))}
              {loadMoreFooter}
            </>
          )
        ) : activeLabelTab === 'all' ? (
          servedForLabelView.length === 0 ? (
            <EmptyMessage>{isSearchActive ? 'Tidak ada hasil' : 'Tidak ada percakapan terbuka'}</EmptyMessage>
          ) : (
            <>
              {labelGroupsWithConversations.map(({ label, conversations: labelConversations }) => (
                <LabelGroupSection
                  key={label.id}
                  name={label.name}
                  color={label.color}
                  conversations={labelConversations}
                  activeConversationId={activeConversationId}
                  onSelectConversation={onSelectConversation}
                />
              ))}
              {unlabeledConversations.length > 0 && (
                <LabelGroupSection
                  name="Tanpa label"
                  color={UNLABELED_COLOR}
                  conversations={unlabeledConversations}
                  activeConversationId={activeConversationId}
                  onSelectConversation={onSelectConversation}
                />
              )}
              {loadMoreFooter}
            </>
          )
        ) : activeLabelConversations.length === 0 ? (
          <EmptyMessage>{isSearchActive ? 'Tidak ada hasil' : 'Tidak ada percakapan pada label ini'}</EmptyMessage>
        ) : (
          <>
            {activeLabelConversations.map((conversation) => (
              <ConversationItem
                key={conversation.id}
                conversation={conversation}
                isActive={conversation.id === activeConversationId}
                onClick={() => onSelectConversation(conversation)}
              />
            ))}
            {loadMoreFooter}
          </>
        )}
      </div>
    </div>
  );
}

const HEADER_ICON_BUTTON =
  'relative w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 transition-colors duration-150 ease-out';

const UNLABELED_COLOR = '#a3a3a3';

/** Compact list time: 14:05 today, Kemarin, a weekday this week, otherwise 28 Nov. */
function formatListTime(iso: string): string {
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return '';
  if (isToday(date)) return format(date, 'HH:mm');
  if (isYesterday(date)) return 'Kemarin';
  if (differenceInCalendarDays(new Date(), date) < 7) return format(date, 'EEE', { locale: localeId });
  return format(date, 'd MMM', { locale: localeId });
}

function ListSpinner() {
  return (
    <div className="py-8 flex justify-center" role="status" aria-label="Memuat">
      <div className="animate-spin rounded-full h-5 w-5 border-2 border-line border-t-accent-strong" />
    </div>
  );
}

function EmptyMessage({ children }: { children: React.ReactNode }) {
  return <div className="px-8 py-12 text-center text-sm text-ink-3">{children}</div>;
}

interface SearchFieldProps {
  value: string;
  onChange: (value: string) => void;
  autoFocus?: boolean;
}

function SearchField({ value, onChange, autoFocus }: SearchFieldProps) {
  return (
    <div className="relative">
      <Search
        className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-ink-3 pointer-events-none"
        strokeWidth={1.5}
      />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Cari nama atau nomor"
        aria-label="Cari nama atau nomor"
        autoFocus={autoFocus}
        className="w-full h-9 pl-9 pr-9 rounded-lg bg-surface-raised border border-line text-sm text-ink placeholder:text-ink-3 focus:outline-none focus:bg-white focus:border-accent transition-colors duration-150 ease-out"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Hapus pencarian"
          className="absolute right-1.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-md flex items-center justify-center text-ink-3 hover:text-ink hover:bg-white transition-colors duration-150"
        >
          <X className="w-4 h-4" strokeWidth={1.5} />
        </button>
      )}
    </div>
  );
}

interface LabelFilterOptionProps {
  name: string;
  color?: string;
  selected: boolean;
  onClick: () => void;
}

function LabelFilterOption({ name, color, selected, onClick }: LabelFilterOptionProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={clsx(
        'w-full h-9 px-3 rounded-lg text-left text-sm flex items-center gap-2.5 transition-colors duration-150',
        selected ? 'bg-accent-soft text-ink' : 'text-ink-2 hover:bg-surface-raised'
      )}
    >
      <span className="w-4 h-4 flex items-center justify-center flex-shrink-0">
        {selected && <Check className="w-4 h-4 text-accent-strong" strokeWidth={1.5} />}
      </span>
      {color && <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: color }} />}
      <span className="flex-1 truncate">{name}</span>
    </button>
  );
}

interface ViewModeButtonProps {
  label: string;
  active: boolean;
  onClick: () => void;
}

function ViewModeButton({ label, active, onClick }: ViewModeButtonProps) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={clsx(
        'flex-1 h-7 rounded-md text-xs font-medium transition-colors duration-150 ease-out',
        active ? 'bg-white text-ink shadow-soft-sm' : 'text-ink-3 hover:text-ink'
      )}
    >
      {label}
    </button>
  );
}

interface EmptyListStateProps {
  statusFilter: ConversationFilter;
  searching: boolean;
}

const EMPTY_LIST_COPY: Record<ConversationFilter, string> = {
  all: 'Belum ada percakapan',
  served: 'Tidak ada percakapan terbuka',
  unread: 'Semua pesan sudah dibaca',
  awaiting_reply: 'Semua percakapan sudah dibalas',
  resolved: 'Belum ada percakapan selesai',
};

function EmptyListState({ statusFilter, searching }: EmptyListStateProps) {
  if (searching) {
    return (
      <div className="px-8 py-12 text-center">
        <Search className="w-6 h-6 mx-auto mb-3 text-ink-3" strokeWidth={1.5} />
        <p className="text-sm font-medium text-ink">Tidak ada hasil</p>
        <p className="text-sm text-ink-3">Coba kata kunci lain</p>
      </div>
    );
  }

  return <EmptyMessage>{EMPTY_LIST_COPY[statusFilter]}</EmptyMessage>;
}

interface LabelGroupSectionProps {
  name: string;
  color: string;
  conversations: Conversation[];
  activeConversationId?: string;
  onSelectConversation: (conversation: Conversation) => void;
}

function LabelGroupSection({ name, color, conversations, activeConversationId, onSelectConversation }: LabelGroupSectionProps) {
  return (
    <section>
      <div className="px-4 pt-4 pb-2 flex items-center gap-2 border-b border-line">
        <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: color }} />
        <span className="text-xs font-medium text-ink-2 truncate">{name}</span>
        <span className="font-mono text-[11px] text-ink-3 tnum">{conversations.length}</span>
      </div>
      {conversations.map((conversation) => (
        <ConversationItem
          key={conversation.id}
          conversation={conversation}
          isActive={conversation.id === activeConversationId}
          onClick={() => onSelectConversation(conversation)}
        />
      ))}
    </section>
  );
}

interface FilterTabProps {
  label: string;
  count: number;
  active: boolean;
  onClick: () => void;
}

function FilterTab({ label, count, active, onClick }: FilterTabProps) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={clsx(
        'flex-auto min-w-0 px-1.5 pt-2 pb-2 -mb-px border-b-2 text-center transition-colors duration-150 ease-out',
        active ? 'border-accent-strong text-ink' : 'border-transparent text-ink-3 hover:text-ink'
      )}
    >
      <span className="block text-xs font-medium leading-4 whitespace-nowrap">{label}</span>
      <span className={clsx('block font-mono text-[11px] leading-4 tnum mt-0.5', active ? 'text-ink-2' : 'text-ink-3')}>
        {count}
      </span>
    </button>
  );
}

interface LabelTabProps {
  name: string;
  count: number;
  active: boolean;
  onClick: () => void;
  color?: string;
}

function LabelTab({ name, count, active, onClick, color }: LabelTabProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={clsx(
        'flex-shrink-0 h-7 px-2.5 rounded-md text-xs font-medium transition-colors duration-150 ease-out flex items-center gap-1.5',
        active ? 'bg-accent-soft text-accent-strong' : 'text-ink-2 hover:bg-surface-raised'
      )}
    >
      {color && <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: color }} />}
      <span className="whitespace-nowrap">{name}</span>
      <span className={clsx('font-mono text-[11px] tnum', active ? 'text-accent-strong' : 'text-ink-3')}>{count}</span>
    </button>
  );
}

interface ConversationItemProps {
  conversation: Conversation;
  isActive: boolean;
  onClick: () => void;
}

function ConversationItem({ conversation, isActive, onClick }: ConversationItemProps) {
  const displayName = conversation.contact.name || conversation.contact.phoneNumber;
  const hasUnread = conversation.unreadCount > 0;
  const isWaiting = isAwaitingReply(conversation);
  const labels = conversation.contact.labels ?? [];

  return (
    <div
      onClick={onClick}
      className={clsx(
        'px-4 py-3 cursor-pointer border-b border-line transition-colors duration-150 ease-out',
        isActive ? 'bg-accent-soft' : 'bg-white hover:bg-surface-page'
      )}
    >
      <div className="flex items-start gap-3">
        {/* Avatar */}
        <div className="relative flex-shrink-0">
          <Avatar name={displayName} size="md" />
          <div className="absolute -bottom-0.5 -left-0.5">
            <ChannelIcon channel={conversation.contact.channel} className="w-4 h-4" />
          </div>
          {conversation.assignedAgent && (
            <div
              className="absolute -bottom-0.5 -right-1 w-5 h-5 rounded-full bg-surface-raised ring-2 ring-white text-ink-2 flex items-center justify-center"
              title={`Ditangani oleh ${conversation.assignedAgent.name}`}
            >
              <span className="text-[11px] font-medium leading-none">
                {conversation.assignedAgent.name.charAt(0).toUpperCase()}
              </span>
            </div>
          )}
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2 h-5">
            <h3 className="text-sm font-medium text-ink truncate">{displayName}</h3>
            <span className="font-mono text-[11px] text-ink-3 tnum whitespace-nowrap">
              {formatListTime(conversation.lastMessageAt)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 h-5 mt-0.5">
            <p className={clsx('text-sm truncate flex-1', hasUnread ? 'text-ink-2 font-medium' : 'text-ink-3')}>
              {conversation.lastMessageText || 'Belum ada pesan'}
            </p>
            <div className="flex items-center gap-2 flex-shrink-0">
              {isWaiting && <WaitingStamp since={conversation.lastMessageAt} />}
              {hasUnread && (
                <span
                  className="min-w-5 h-5 px-1.5 rounded-full bg-accent-strong bg-grad-button text-white font-mono text-[11px] leading-5 text-center tnum"
                  aria-label={`${conversation.unreadCount} pesan belum dibaca`}
                >
                  {conversation.unreadCount}
                </span>
              )}
            </div>
          </div>

          {/* Labels */}
          {labels.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-2">
              {labels.map((label) => (
                <span
                  key={label.id}
                  className="inline-flex items-center gap-1 h-5 px-1.5 rounded border border-line bg-white text-[11px] leading-none text-ink-2"
                >
                  <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: label.color }} />
                  {label.name}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
