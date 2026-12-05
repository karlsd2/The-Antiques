import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { money } from '../lib/utils'
import type { Transaction } from '../types'

export function useAdminTransactions() {
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)

  useEffect(() => {
    fetchTransactions()
  }, [])

  async function fetchTransactions() {
    try {
      setLoading(true)
      setError(null)

      // Fetch all orders with order items, buyer profiles, and seller profiles
      const { data: orders, error: ordersError } = await supabase
        .from('orders')
        .select(`
          *,
          order_items (
            *,
            products (
              seller_id,
              profiles!products_seller_id_fkey (
                full_name
              )
            )
          ),
          profiles!orders_buyer_id_fkey (
            full_name
          )
        `)
        .order('created_at', { ascending: false })

      if (ordersError) throw ordersError

      console.log('Fetched orders:', orders?.length, orders)

      // Transform orders into Transaction format
      const purchaseTransactions: Transaction[] = (orders || []).flatMap((order: any) => {
        const buyerName = order.profiles?.full_name || 'Unknown Buyer'
        const date = new Date(order.created_at).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        })

        return (order.order_items || []).map((item: any) => ({
          id: order.order_number,
          buyer: buyerName,
          seller: item.products?.profiles?.full_name || 'Unknown Seller',
          description: item.product_name,
          date,
          amount: money(item.price),
          status: order.status,
          kind: 'Purchase' as const,
        }))
      })

      console.log('Transformed transactions:', purchaseTransactions.length, purchaseTransactions)
      setTransactions(purchaseTransactions)
    } catch (err) {
      setError(err as Error)
      console.error('Error fetching admin transactions:', err)
    } finally {
      setLoading(false)
    }
  }

  return {
    transactions,
    loading,
    error,
    refetch: fetchTransactions,
  }
}
