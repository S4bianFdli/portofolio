// Vercel Function: POST /api/contact
// Pesan sebenarnya disimpan ke Firestore oleh frontend; endpoint ini hanya validasi ringan.
export async function POST(request: Request): Promise<Response> {
  let body: any;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Invalid JSON' }, { status: 400 });
  }
  const { name, email, message } = body ?? {};
  if (!name || !email || !message) {
    return Response.json({ error: 'All fields are required' }, { status: 400 });
  }
  return Response.json({ success: true, message: 'Message sent successfully' });
}
