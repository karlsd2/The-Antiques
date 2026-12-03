import { useState, useEffect } from 'react';
import { Icon } from '../components/Icon';
import { ConversationPanel, ChatPanel } from '../components/messages';
import { useAuth } from '../hooks/useAuth';
import { useConversations } from '../hooks/useConversations';
import { useMessages } from '../hooks/useMessages';
import { supabase } from '../lib/supabase';
import '../components/messages/Messages.css';
import type { Page, Product, UserRole, ChatMessage, Conversation } from '../types';

export function Messages({
  role,
  navigate,
  products = [],
  conversationId: initialConversationId,
}: {
  role: UserRole;
  navigate: (page: Page, product?: Product) => void;
  products?: Product[];
  conversationId?: string;
}) {
  const { user } = useAuth();
  const [activeId, setActiveId] = useState<string | undefined>(initialConversationId);
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState('');

  // Fetch conversations from Supabase
  // Admins don't participate in buyer-seller conversations, so only fetch for buyer/seller
  const { conversations, loading: conversationsLoading, error: conversationsError, refetch: refetchConversations } = useConversations(
    user?.id || null,
    role === 'admin' ? 'buyer' : role // Fallback for type safety, though admins shouldn't access this page
  );

  // Set active conversation when conversationId prop changes
  useEffect(() => {
    if (initialConversationId) {
      setActiveId(initialConversationId);
    }
  }, [initialConversationId]);

  // Fetch messages for selected conversation
  const { messages, loading: messagesLoading, error: messagesError, refetch, addMessage } = useMessages(
    activeId || null,
    user?.id || null
  );

  const active = conversations.find(
    (conversation) => conversation.id === activeId
  );

  // Mark messages as read when conversation is selected
  useEffect(() => {
    if (activeId && user?.id) {
      markMessagesAsRead(activeId);
    }
  }, [activeId, user?.id]);

  async function markMessagesAsRead(conversationId: string) {
    try {
      const { error } = await supabase.rpc('mark_conversation_as_read', {
        p_conversation_id: conversationId,
      });
      if (error) {
        console.error('Error marking messages as read:', error);
      } else {
        const opened = conversations.find((c) => c.id === conversationId);
        if ((opened?.unread_count || 0) > 0) {
          refetchConversations();
        }
      }
    } catch (err) {
      console.error('Error marking messages as read:', err);
    }
  }

  const visible = conversations.filter((conversation) => {
    const person =
      role === 'buyer' ? conversation.seller_name : conversation.buyer_name;

    return `${person} ${conversation.product.name}`
      .toLowerCase()
      .includes(search.toLowerCase());
  });

  const sendMessage = async (event: React.FormEvent, images: File[] = []) => {
    event.preventDefault();

    if (!draft.trim() && images.length === 0 || !user?.id) return;

    const messageBody = draft.trim();

    try {
      let conversationId = activeId;

      // If no conversation is selected, this is an error state
      // In a real app, you'd handle this differently (e.g., from product page)
      if (!conversationId) {
        alert('Please select a conversation to send a message.');
        return;
      }

      // Upload images if any
      const imageUrls: string[] = [];
      for (const file of images) {
        const fileExt = file.name.split('.').pop();
        const fileName = `${Date.now()}-${Math.random()}.${fileExt}`;
        const filePath = `message-images/${user.id}/${fileName}`;

        const { error: uploadError } = await supabase.storage
          .from('message-images')
          .upload(filePath, file);

        if (uploadError) {
          console.error('Failed to upload image:', uploadError);
          alert(`Failed to upload image: ${uploadError.message}. Please check if the 'message-images' storage bucket exists and has proper permissions.`);
          return;
        }

        const { data: { publicUrl } } = supabase.storage
          .from('message-images')
          .getPublicUrl(filePath);

        imageUrls.push(publicUrl);
      }

      // Send the message to Supabase and return the inserted data
      const { data: messageData, error: messageError } = await supabase
        .from('messages')
        .insert({
          conversation_id: conversationId,
          sender_id: user.id,
          body: messageBody,
          images: imageUrls,
        })
        .select()
        .single();

      if (messageError) throw messageError;

      // Clear the draft
      setDraft('');

      // Immediately add the message to local state so sender sees it without waiting for Realtime
      if (messageData) {
        addMessage(messageData);
      }
    } catch (err) {
      console.error('Error sending message:', err);
      alert('Failed to send message. Please try again.');
    }
  };

  const handleDeleteConversation = async () => {
    if (!activeId || !user?.id) return;

    try {
      console.log('Deleting conversation:', activeId, 'for user:', user.id);
      const { error } = await supabase
        .from('conversations')
        .delete()
        .eq('id', activeId);

      if (error) {
        console.error('Supabase delete error:', error);
        throw error;
      }

      // Clear the active conversation
      setActiveId(undefined);

      // Refetch conversations to update the list
      refetchConversations();
    } catch (err) {
      console.error('Error deleting conversation:', err);
      alert(`Failed to delete conversation: ${(err as any).message}`);
    }
  };

  // Format timestamp for display
  const formatTime = (timestamp: string) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;

    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  // Convert database messages to UI format
  const uiMessages: ChatMessage[] = messages.map((msg) => ({
    id: msg.id,
    conversation_id: msg.conversation_id,
    sender_id: msg.sender_id,
    body: msg.body,
    created_at: msg.created_at,
    read_at: msg.read_at,
    is_me: msg.is_me,
    images: msg.images,
  }));

  if (conversationsLoading) {
    return (
      <main className="messages-page">
        <div className="messages-intro">
          <div>
            <span className="eyebrow">
              {role === 'buyer' ? 'Your conversations' : 'Buyer conversations'}
            </span>
            <h1>Messages</h1>
          </div>
          <p>
            {role === 'buyer'
              ? 'Ask sellers about the pieces you love.'
              : 'Help collectors feel confident about every piece.'}
          </p>
        </div>
        <div className="messenger">
          <ConversationPanel
            conversations={[]}
            activeId={activeId}
            role={role}
            search={search}
            onSearchChange={setSearch}
            onConversationSelect={setActiveId}
          />
          <section className="chat-panel">
            <div className="chat-header">
              <div>Loading conversations...</div>
            </div>
          </section>
        </div>
      </main>
    );
  }

  if (conversationsError) {
    return (
      <main className="messages-page">
        <div className="messages-intro">
          <div>
            <span className="eyebrow">
              {role === 'buyer' ? 'Your conversations' : 'Buyer conversations'}
            </span>
            <h1>Messages</h1>
          </div>
          <p>
            {role === 'buyer'
              ? 'Ask sellers about the pieces you love.'
              : 'Help collectors feel confident about every piece.'}
          </p>
        </div>
        <div className="messenger">
          <ConversationPanel
            conversations={[]}
            activeId={activeId}
            role={role}
            search={search}
            onSearchChange={setSearch}
            onConversationSelect={setActiveId}
          />
          <section className="chat-panel">
            <div className="chat-header">
              <div>Error loading conversations: {conversationsError.message}</div>
            </div>
          </section>
        </div>
      </main>
    );
  }

  if (!active) {
    return (
      <main className="messages-page">
        <div className="messages-intro">
          <div>
            <span className="eyebrow">
              {role === 'buyer' ? 'Your conversations' : 'Buyer conversations'}
            </span>
            <h1>Messages</h1>
          </div>
          <p>
            {role === 'buyer'
              ? 'Ask sellers about the pieces you love.'
              : 'Help collectors feel confident about every piece.'}
          </p>
        </div>
        <div className="messenger">
          <ConversationPanel
            conversations={visible}
            activeId={activeId}
            role={role}
            search={search}
            onSearchChange={setSearch}
            onConversationSelect={setActiveId}
          />
          <section className="chat-panel">
            <div className="chat-header">
              <div>Select a conversation to start messaging</div>
            </div>
          </section>
        </div>
      </main>
    );
  }

  return (
    <main className="messages-page">
      <div className="messages-intro">
        <div>
          <span className="eyebrow">
            {role === 'buyer' ? 'Your conversations' : 'Buyer conversations'}
          </span>
          <h1>Messages</h1>
        </div>

        <p>
          {role === 'buyer'
            ? 'Ask sellers about the pieces you love.'
            : 'Help collectors feel confident about every piece.'}
        </p>
      </div>

      <div className="messenger">
        <ConversationPanel
          conversations={visible}
          activeId={activeId}
          role={role}
          search={search}
          onSearchChange={setSearch}
          onConversationSelect={setActiveId}
        />

        <ChatPanel
          conversation={active}
          role={role}
          messages={uiMessages}
          draft={draft}
          onDraftChange={setDraft}
          onSendMessage={sendMessage}
          onNavigate={navigate}
          onDeleteConversation={handleDeleteConversation}
        />
      </div>

      <p className="message-safety">
        <Icon name="shield" size={14} />
        For your protection, keep payments and communication within The Antiques.
      </p>
    </main>
  );
}
