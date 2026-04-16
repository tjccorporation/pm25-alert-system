export async function getAirQuality() {
  const API_KEY = process.env.IQAIR_API_KEY;
  // ตัวอย่างดึงข้อมูลของจังหวัดอุบลราชธานี
  const city = "Ubon Ratchathani";
  const state = "Ubon Ratchathani";
  const country = "Thailand";

  const url = `https://api.airvisual.com/v2/city?city=${city}&state=${state}&country=${country}&key=${API_KEY}`;

  try {
    const response = await fetch(url);
    const data = await response.json();
    
    if (data.status === "success") {
      const aqius = data.data.current.pollution.aqius; // ค่า AQI
      return aqius;
    }
    return null;
  } catch (error) {
    console.error("Error fetching Air Quality:", error);
    return null;
  }
}