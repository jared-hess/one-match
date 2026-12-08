import type {
  Conversation,
  DeletionRequest,
  OperatorNote,
  DiscoveryProfile,
  Json,
  Message,
  Profile,
  Relationship,
  Swipe
} from './domain';

type RowTable<Row, Insert = Partial<Row>, Update = Partial<Row>> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

export type ProfileInsert = Partial<Omit<Profile, 'id' | 'created_at' | 'updated_at'>> & {
  user_id: string;
  role?: 'user';
};

export type ProfileUpdate = Partial<
  Omit<Profile, 'id' | 'user_id' | 'created_at' | 'updated_at' | 'role'>
> & {
  role?: 'user';
};

export type DiscoveryProfileInsert = Partial<
  Omit<DiscoveryProfile, 'id' | 'created_at' | 'updated_at'>
> & {
  id?: string;
  slug: string;
  internal_label: string;
  bio: string;
};

export type DiscoveryProfileUpdate = Partial<
  Omit<DiscoveryProfile, 'id' | 'created_at' | 'updated_at'>
>;

export type MessageInsert = Pick<Message, 'conversation_id' | 'sender_id' | 'body'>;

export type OperatorNoteInsert = Pick<OperatorNote, 'relationship_id' | 'author_user_id' | 'note'>;

export interface Database {
  public: {
    Tables: {
      profiles: RowTable<Profile, ProfileInsert, ProfileUpdate>;
      discovery_profiles: RowTable<
        DiscoveryProfile,
        DiscoveryProfileInsert,
        DiscoveryProfileUpdate
      >;
      swipes: RowTable<Swipe>;
      relationships: RowTable<Relationship>;
      conversations: RowTable<Conversation>;
      messages: RowTable<Message, MessageInsert>;
      operator_notes: RowTable<OperatorNote, OperatorNoteInsert>;
      deletion_requests: RowTable<DeletionRequest>;
    };
    Views: Record<string, never>;
    Functions: {
      record_swipe: {
        Args: {
          p_discovery_profile_id: string;
          p_direction: Swipe['direction'];
        };
        Returns: Swipe;
      };
      operator_decide_relationship: {
        Args: {
          p_relationship_id: string;
          p_status: Relationship['status'];
        };
        Returns: Relationship;
      };
      ensure_conversation_for_match: {
        Args: {
          p_relationship_id: string;
        };
        Returns: Conversation;
      };
      request_deletion: {
        Args: Record<string, never>;
        Returns: DeletionRequest;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, Json>;
  };
}
