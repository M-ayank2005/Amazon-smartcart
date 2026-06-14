'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';

type Address = {
  id: number;
  fullName: string;
  street: string;
  city: string;
  state: string;
  zipCode: string;
  phone: string;
  isDefault: boolean;
};

export default function AddressesPage() {
  const { user, token, loading } = useAuth();
  const router = useRouter();
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [fetching, setFetching] = useState(true);
  
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    fullName: '',
    street: '',
    city: '',
    state: '',
    zipCode: '',
    phone: '',
    isDefault: false
  });

  useEffect(() => {
    if (!loading && !user) {
      router.push('/login');
    } else if (user && token) {
      fetchAddresses();
    }
  }, [user, loading, token, router]);

  const fetchAddresses = async () => {
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/addresses`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setAddresses(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setFetching(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this address?')) return;
    try {
      await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/addresses/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      fetchAddresses();
    } catch (err) {
      console.error(err);
    }
  };

  const handleSetDefault = async (address: Address) => {
    try {
      await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/addresses/${address.id}`, {
        method: 'PUT',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}` 
        },
        body: JSON.stringify({ ...address, isDefault: true })
      });
      fetchAddresses();
    } catch (err) {
      console.error(err);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/addresses`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}` 
        },
        body: JSON.stringify(formData)
      });
      setShowForm(false);
      setFormData({
        fullName: '', street: '', city: '', state: '', zipCode: '', phone: '', isDefault: false
      });
      fetchAddresses();
    } catch (err) {
      console.error(err);
    }
  };

  if (loading || fetching) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-20 flex flex-col items-center">
        <Loader2 className="animate-spin h-8 w-8 text-[#FF9900] mb-3" />
        <p className="text-[13px] text-[#565959]">Loading your addresses…</p>
      </div>
    );
  }
  if (!user) return null;

  return (
    <div className="max-w-5xl mx-auto p-4 md:p-8">
      <div className="mb-6">
        <div className="text-[14px] text-[#565959] mb-2">
          <Link href="/" className="hover:underline text-[#007185]">Home</Link> › <span className="text-[#C45500]">Your Addresses</span>
        </div>
        <h1 className="text-3xl font-normal text-[#0F1111]">Your Addresses</h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {/* Add new address card */}
        <div 
          onClick={() => setShowForm(true)}
          className="border-2 border-dashed border-[#D5D9D9] rounded-lg p-8 flex flex-col items-center justify-center cursor-pointer hover:bg-gray-50 min-h-[250px]"
        >
          <div className="text-[40px] text-[#C7511F]">+</div>
          <h2 className="text-[20px] font-bold text-[#0F1111] mt-2">Add Address</h2>
        </div>

        {/* Existing addresses */}
        {addresses.map(address => (
          <div key={address.id} className="border border-[#D5D9D9] rounded-lg p-5 relative bg-white">
            {address.isDefault && (
              <div className="absolute top-0 right-0 bg-[#F7CA00] text-[#111] text-[12px] px-2 py-1 rounded-tr-lg rounded-bl-lg font-bold">
                Default
              </div>
            )}
            <div className="font-bold text-[16px] mb-2 mt-2">{address.fullName}</div>
            <div className="text-[14px] text-[#0F1111] leading-relaxed">
              {address.street}<br/>
              {address.city}, {address.state} {address.zipCode}<br/>
              Phone number: {address.phone}
            </div>
            
            <div className="mt-6 flex gap-4 text-[14px]">
              {/* <button className="text-[#007185] hover:underline hover:text-[#C7511F]">Edit</button> */}
              <button onClick={() => handleDelete(address.id)} className="text-[#007185] hover:underline hover:text-[#C7511F]">Remove</button>
              {!address.isDefault && (
                <>
                  <span className="text-[#D5D9D9]">|</span>
                  <button onClick={() => handleSetDefault(address)} className="text-[#007185] hover:underline hover:text-[#C7511F]">Set as Default</button>
                </>
              )}
            </div>
          </div>
        ))}
      </div>

      {showForm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg p-6 max-w-md w-full max-h-[90vh] overflow-y-auto">
            <h2 className="text-[24px] font-bold mb-4">Add a new address</h2>
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div className="flex flex-col">
                <label className="text-[13px] font-bold mb-1">Full name (First and Last name)</label>
                <input required type="text" className="border border-[#a6a6a6] rounded-[3px] p-2" value={formData.fullName} onChange={e => setFormData({...formData, fullName: e.target.value})} />
              </div>
              <div className="flex flex-col">
                <label className="text-[13px] font-bold mb-1">Mobile number</label>
                <input required type="text" className="border border-[#a6a6a6] rounded-[3px] p-2" value={formData.phone} onChange={e => setFormData({...formData, phone: e.target.value})} />
              </div>
              <div className="flex flex-col">
                <label className="text-[13px] font-bold mb-1">Flat, House no., Building, Company, Apartment</label>
                <input required type="text" className="border border-[#a6a6a6] rounded-[3px] p-2" value={formData.street} onChange={e => setFormData({...formData, street: e.target.value})} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col">
                  <label className="text-[13px] font-bold mb-1">City</label>
                  <input required type="text" className="border border-[#a6a6a6] rounded-[3px] p-2" value={formData.city} onChange={e => setFormData({...formData, city: e.target.value})} />
                </div>
                <div className="flex flex-col">
                  <label className="text-[13px] font-bold mb-1">State</label>
                  <input required type="text" className="border border-[#a6a6a6] rounded-[3px] p-2" value={formData.state} onChange={e => setFormData({...formData, state: e.target.value})} />
                </div>
              </div>
              <div className="flex flex-col">
                <label className="text-[13px] font-bold mb-1">PIN code</label>
                <input required type="text" className="border border-[#a6a6a6] rounded-[3px] p-2" value={formData.zipCode} onChange={e => setFormData({...formData, zipCode: e.target.value})} />
              </div>
              
              <div className="flex items-center gap-2 mt-2">
                <input type="checkbox" id="isDefault" checked={formData.isDefault} onChange={e => setFormData({...formData, isDefault: e.target.checked})} />
                <label htmlFor="isDefault" className="text-[13px]">Make this my default address</label>
              </div>

              <div className="flex gap-4 mt-4">
                <button type="submit" className="bg-[#F7CA00] hover:bg-[#F0B800] text-[#111] text-[13px] py-2 px-4 rounded-[3px] border border-[#a88734] border-t-[#c89411] border-b-[#846a29] shadow-[0_1px_0_rgba(255,255,255,0.4)_inset]">
                  Add address
                </button>
                <button type="button" onClick={() => setShowForm(false)} className="bg-gray-100 hover:bg-gray-200 text-[#111] text-[13px] py-2 px-4 rounded-[3px] border border-gray-300">
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
