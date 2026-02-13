import { NextResponse } from 'next/server'

// Echo endpoint - returns exactly what it receives
export async function POST(request: Request) {
    try {
        const body = await request.json()
        
        console.log('=== ECHO DEBUG ===')
        console.log('Received body:', JSON.stringify(body, null, 2))
        console.log('process_ids:', body.process_ids)
        console.log('process_ids type:', typeof body.process_ids)
        console.log('process_ids length:', body.process_ids?.length)
        console.log('==================')

        return NextResponse.json({
            success: true,
            received: body,
            process_ids_info: {
                value: body.process_ids,
                type: typeof body.process_ids,
                isArray: Array.isArray(body.process_ids),
                length: body.process_ids?.length
            }
        })
    } catch (error: any) {
        console.error('Echo error:', error)
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        )
    }
}
