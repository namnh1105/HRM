'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function HrLeavesAliasPage() {
    const router = useRouter();
    useEffect(() => {
        router.replace('/hr/leave-requests');
    }, [router]);
    return null;
}
