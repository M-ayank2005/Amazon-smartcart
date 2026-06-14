'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import ProductImage from '@/components/ProductImage';

type OrderItem = {
  id: number;
  productId: number;
  quantity: number;
  price: number;
  product: {
    id: number;
    name: string;
    imageUrl: string;
  };
};

type Order = {
  id: number;
  total: number;
  status: string;
  createdAt: string;
  items: OrderItem[];
  shippingAddress: any;
};

export default function OrdersPage() {
  const { user, token, loading } = useAuth();
  const router = useRouter();
  const [orders, setOrders] = useState<Order[]>([]);
  const [fetching, setFetching] = useState(true);

  useEffect(() => {
    if (!loading && !user) {
      router.push('/login');
    } else if (user && token) {
      fetchOrders();
    }
  }, [user, loading, token, router]);

  const fetchOrders = async () => {
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/orders`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setOrders(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setFetching(false);
    }
  };

  if (loading || fetching) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-20 flex flex-col items-center">
        <Loader2 className="animate-spin h-8 w-8 text-[#FF9900] mb-3" />
        <p className="text-[13px] text-[#565959]">Loading your orders…</p>
      </div>
    );
  }
  if (!user) return null;

  return (
    <div className="max-w-5xl mx-auto p-4 md:p-8">
      <div className="mb-6">
        <div className="text-[14px] text-[#565959] mb-2">
          <Link href="/" className="hover:underline text-[#007185]">Home</Link> › <span className="text-[#C45500]">Your Orders</span>
        </div>
        <h1 className="text-3xl font-normal text-[#0F1111] mb-6">Your Orders</h1>
      </div>

      {orders.length === 0 ? (
        <div className="text-center py-10">
          <p className="text-[15px] font-bold">You have not placed any orders yet.</p>
          <Link href="/" className="text-[#007185] hover:underline mt-2 inline-block">Continue shopping</Link>
        </div>
      ) : (
        <div className="space-y-6">
          {orders.map(order => (
            <div key={order.id} className="border border-[#D5D9D9] rounded-lg overflow-hidden bg-white">
              {/* Order Header */}
              <div className="bg-[#F0F2F2] border-b border-[#D5D9D9] p-4 flex flex-wrap justify-between text-[13px] text-[#565959]">
                <div className="flex gap-8">
                  <div>
                    <div className="uppercase">Order Placed</div>
                    <div className="text-[#0F1111]">{new Date(order.createdAt).toLocaleDateString()}</div>
                  </div>
                  <div>
                    <div className="uppercase">Total</div>
                    <div className="text-[#0F1111]">₹{order.total.toLocaleString()}</div>
                  </div>
                  <div>
                    <div className="uppercase">Ship To</div>
                    <div className="text-[#007185] hover:underline cursor-pointer group relative">
                      {order.shippingAddress?.fullName || user.name}
                      {/* Tooltip */}
                      {order.shippingAddress && (
                        <div className="absolute top-5 left-0 w-64 bg-white border border-gray-300 shadow-lg p-3 hidden group-hover:block z-10 text-[#0F1111]">
                          <div className="font-bold">{order.shippingAddress.fullName}</div>
                          <div>{order.shippingAddress.street}</div>
                          <div>{order.shippingAddress.city}, {order.shippingAddress.state} {order.shippingAddress.zipCode}</div>
                          <div>Phone: {order.shippingAddress.phone}</div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
                <div className="text-right mt-2 sm:mt-0">
                  <div className="uppercase">Order # {order.id.toString().padStart(6, '0')}</div>
                  <div className="text-[#007185] hover:underline cursor-pointer">View order details</div>
                </div>
              </div>
              
              {/* Order Items */}
              <div className="p-4">
                <h3 className="font-bold text-[18px] mb-4 text-[#0F1111]">
                  {order.status === 'COMPLETED' ? 'Order Successful' : order.status}
                </h3>
                <div className="space-y-6">
                  {order.items.map(item => (
                    <div key={item.id} className="flex gap-4">
                      <div className="w-[90px] h-[90px] flex-shrink-0">
                        <ProductImage src={item.product.imageUrl} alt={item.product.name} className="w-full h-full object-contain" />
                      </div>
                      <div className="flex-1">
                        <Link href={`/product/${item.productId}`} className="text-[14px] text-[#007185] hover:text-[#C7511F] hover:underline leading-snug line-clamp-2">
                          {item.product.name}
                        </Link>
                        <div className="text-[12px] text-[#565959] mt-1">Qty: {item.quantity}</div>
                        <div className="mt-2">
                          <button className="bg-[#FFD814] hover:bg-[#F7CA00] text-[#0F1111] text-[12px] py-1 px-4 rounded-full border border-[#FCD200]">
                            Buy it again
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
