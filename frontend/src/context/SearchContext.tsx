'use client';

import React, { createContext, useContext, useState, ReactNode } from 'react';

export type ShoppingPlanGroup = {
  group: string;
  reason: string;
  priority: 'must_have' | 'nice_to_have';
};

export type CartItemWithProduct = {
  id: number;
  name: string;
  description: string;
  price: number;
  imageUrl: string | null;
  rating: number;
  numReviews: number;
  categoryId: number;
  quantity: number;
};

export type GeneratedCart = {
  id: string;
  name: string;
  strategy: 'best_reviewed' | 'budget_saver' | 'personalized';
  items: CartItemWithProduct[];
  subtotal: number;
  budget: number;
  budgetRemaining: number;
  confidenceScore: number;
  explanation: string;
  coveredGroups: string[];
  missingImportantItems: string[];
};

export type SmartCartResponse = {
  originalPrompt: string;
  detectedGoal: string;
  budget: number;
  budgetType: 'user_provided' | 'inferred';
  budgetMode: 'hard_cap' | 'exact_target' | 'flexible';
  budgetReason: string;
  shoppingPlan: ShoppingPlanGroup[];
  generatedCarts: GeneratedCart[];
  missingCatalogNeeds: string[];
  reasoningSummary: string;
  warnings: string[];
};

export type Product = {
  id: number;
  name: string;
  description: string;
  price: number;
  imageUrl: string | null;
  rating: number;
  numReviews: number;
  categoryId: number;
};

type SearchContextType = {
  searchResults: Product[] | null;
  smartCartResponse: SmartCartResponse | null;
  isSearching: boolean;
  searchQuery: string;
  setSearchResults: (results: Product[] | null) => void;
  setSmartCartResponse: (response: SmartCartResponse | null) => void;
  setIsSearching: (loading: boolean) => void;
  setSearchQuery: (query: string) => void;
  clearSearch: () => void;
};

const SearchContext = createContext<SearchContextType | undefined>(undefined);

export function SearchProvider({ children }: { children: ReactNode }) {
  const [searchResults, setSearchResults] = useState<Product[] | null>(null);
  const [smartCartResponse, setSmartCartResponse] = useState<SmartCartResponse | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const clearSearch = () => {
    setSearchResults(null);
    setSmartCartResponse(null);
    setIsSearching(false);
    setSearchQuery('');
  };

  return (
    <SearchContext.Provider value={{ searchResults, smartCartResponse, isSearching, searchQuery, setSearchResults, setSmartCartResponse, setIsSearching, setSearchQuery, clearSearch }}>
      {children}
    </SearchContext.Provider>
  );
}

export function useSearch() {
  const context = useContext(SearchContext);
  if (context === undefined) {
    throw new Error('useSearch must be used within a SearchProvider');
  }
  return context;
}
