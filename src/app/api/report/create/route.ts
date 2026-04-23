import { NextResponse } from 'next/server';
import { prisma } from '../../../../lib/prisma'; // เช็ค path ให้ตรงกับเครื่องคุณนะครับ

export async function POST(request: Request) {
  try {
    const body = await request.json();
    
    // 1. จัดการประเภทปัญหา (ถ้าเลือก "อื่นๆ" ให้เอาข้อความที่พิมพ์มาต่อท้าย)
    let finalType = body.type;
    if (body.type === 'อื่นๆ' && body.otherTypeDetail) {
      finalType = `อื่นๆ: ${body.otherTypeDetail}`;
    }

    // 2. Description บังคับส่ง (ตาม Schema @db.Text)
    const finalDescription = body.detail && body.detail.trim() !== '' 
      ? body.detail 
      : 'ไม่มีรายละเอียดเพิ่มเติม';

    // 3. 💾 บันทึกลงตาราง disaster_reports
    const newReport = await prisma.disasterReport.create({
      data: {
        type: finalType,
        locationDetails: body.location,
        description: finalDescription,
        latitude: body.latitude ? parseFloat(body.latitude) : null,
        longitude: body.longitude ? parseFloat(body.longitude) : null,
        reporterName: body.name || 'ไม่ประสงค์ออกนาม (Web)', // ใส่ (Web) ให้รู้ว่ามาจากหน้าเว็บ
        reporterPhone: body.phone || null,
        // ไม่ต้องส่ง userId เพราะแจ้งผ่านเว็บจะไม่มี LINE ID
        // status ไม่ต้องส่ง เพราะ Prisma จะใช้ค่า default("pending") ให้เอง
      },
    });

    // ✨ ทริคเสริม: ถ้าคุณใช้ PostGIS และอยากให้จุดไปโผล่ในแผนที่ด้วย
    // หากมีละติจูด/ลองจิจูด สามารถอัปเดตฟิลด์ location แบบ Raw Query ทีหลังได้
    if (body.latitude && body.longitude) {
        await prisma.$executeRaw`
          UPDATE disaster_reports 
          SET location = ST_SetSRID(ST_MakePoint(${parseFloat(body.longitude)}, ${parseFloat(body.latitude)}), 4326)
          WHERE id = ${newReport.id}
        `;
    }

    return NextResponse.json({ success: true, data: newReport });

  } catch (error: any) {
    console.error("🚨 Create Disaster Report Error:", error.message);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}