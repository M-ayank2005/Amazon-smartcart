// Shared frontend types for the DB-backed collaborative Squad Cart system (Phase 8).

export type SquadVoter = { id: number; name: string };

export type SquadMember = { id: number; name: string; isOwner: boolean };

export type SquadCartProduct = {
  id: number;
  name: string;
  description: string;
  price: number;
  imageUrl: string | null;
  rating: number;
  numReviews: number;
  categoryId: number;
  category?: { id: number; name: string } | null;
};

export type SquadCartItem = {
  id: number;
  productId: number;
  quantity: number;
  product: SquadCartProduct;
  likeCount: number;
  dislikeCount: number;
  currentUserVote: 'LIKE' | 'DISLIKE' | null;
  likedBy: SquadVoter[];
  dislikedBy: SquadVoter[];
};

export type SquadCart = {
  id: number;
  name: string;
  description: string | null;
  shareCode: string;
  status: 'OPEN' | 'MOVED';
  createdAt: string;
  updatedAt: string;
  owner: SquadVoter;
  isOwner: boolean;
  items: SquadCartItem[];
  itemCount: number;
  subtotal: number;
  members: SquadMember[];
};

export type MoveToMainResult = {
  success: boolean;
  items: { product: SquadCartProduct; quantity: number }[];
};
