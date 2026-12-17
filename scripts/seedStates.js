// Loads Indian states, union territories and major cities. Safe to run again: npm run seed
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
const mongoose = require("../DB connection/DatabaseConn");
const State = require("../DB connection/Models/state");
const City = require("../DB connection/Models/city");

const DATA = {
  "AP|Andhra Pradesh": "Visakhapatnam,Vijayawada,Guntur,Nellore,Kurnool,Tirupati,Rajahmundry,Kakinada,Kadapa,Anantapur",
  "AR|Arunachal Pradesh": "Itanagar,Naharlagun,Pasighat,Tawang,Ziro",
  "AS|Assam": "Guwahati,Silchar,Dibrugarh,Jorhat,Nagaon,Tinsukia,Tezpur",
  "BR|Bihar": "Patna,Gaya,Bhagalpur,Muzaffarpur,Darbhanga,Purnia,Arrah,Begusarai",
  "CG|Chhattisgarh": "Raipur,Bhilai,Bilaspur,Korba,Durg,Raigarh,Jagdalpur",
  "GA|Goa": "Panaji,Margao,Vasco da Gama,Mapusa,Ponda",
  "GJ|Gujarat": "Ahmedabad,Surat,Vadodara,Rajkot,Bhavnagar,Jamnagar,Junagadh,Gandhinagar,Anand,Navsari",
  "HR|Haryana": "Faridabad,Gurugram,Panipat,Ambala,Yamunanagar,Rohtak,Hisar,Karnal,Sonipat,Panchkula",
  "HP|Himachal Pradesh": "Shimla,Mandi,Solan,Dharamshala,Kullu,Manali,Una",
  "JH|Jharkhand": "Ranchi,Jamshedpur,Dhanbad,Bokaro,Deoghar,Hazaribagh,Giridih",
  "KA|Karnataka": "Bengaluru,Mysuru,Hubballi,Mangaluru,Belagavi,Kalaburagi,Davanagere,Ballari,Shivamogga,Tumakuru,Udupi",
  "KL|Kerala": "Thiruvananthapuram,Kochi,Kozhikode,Thrissur,Kollam,Kannur,Alappuzha,Palakkad,Kottayam,Malappuram",
  "MP|Madhya Pradesh": "Indore,Bhopal,Jabalpur,Gwalior,Ujjain,Sagar,Dewas,Satna,Ratlam,Rewa",
  "MH|Maharashtra": "Mumbai,Pune,Nagpur,Thane,Nashik,Chhatrapati Sambhajinagar,Solapur,Kolhapur,Amravati,Navi Mumbai,Nanded,Sangli,Jalgaon",
  "MN|Manipur": "Imphal,Thoubal,Kakching,Churachandpur",
  "ML|Meghalaya": "Shillong,Tura,Jowai,Nongstoin",
  "MZ|Mizoram": "Aizawl,Lunglei,Champhai,Serchhip",
  "NL|Nagaland": "Kohima,Dimapur,Mokokchung,Tuensang,Wokha",
  "OD|Odisha": "Bhubaneswar,Cuttack,Rourkela,Berhampur,Sambalpur,Puri,Balasore",
  "PB|Punjab": "Ludhiana,Amritsar,Jalandhar,Patiala,Bathinda,Mohali,Hoshiarpur,Pathankot,Moga",
  "RJ|Rajasthan": "Jaipur,Jodhpur,Kota,Bikaner,Ajmer,Udaipur,Bhilwara,Alwar,Sikar,Pali,Barmer,Jaisalmer,Jalore,Sirohi",
  "SK|Sikkim": "Gangtok,Namchi,Gyalshing,Mangan",
  "TN|Tamil Nadu": "Chennai,Coimbatore,Madurai,Tiruchirappalli,Salem,Tirunelveli,Tiruppur,Vellore,Erode,Thoothukudi",
  "TS|Telangana": "Hyderabad,Warangal,Nizamabad,Karimnagar,Khammam,Ramagundam,Mahbubnagar",
  "TR|Tripura": "Agartala,Udaipur,Dharmanagar,Kailashahar",
  "UP|Uttar Pradesh": "Lucknow,Kanpur,Ghaziabad,Agra,Varanasi,Meerut,Prayagraj,Noida,Bareilly,Aligarh,Moradabad,Gorakhpur,Jhansi,Mathura,Ayodhya",
  "UK|Uttarakhand": "Dehradun,Haridwar,Roorkee,Haldwani,Rudrapur,Rishikesh,Nainital",
  "WB|West Bengal": "Kolkata,Howrah,Durgapur,Asansol,Siliguri,Bardhaman,Malda,Kharagpur",
  "AN|Andaman and Nicobar Islands": "Port Blair",
  "CH|Chandigarh": "Chandigarh",
  "DD|Dadra and Nagar Haveli and Daman and Diu": "Daman,Diu,Silvassa",
  "DL|Delhi": "New Delhi,Delhi,Dwarka,Rohini",
  "JK|Jammu and Kashmir": "Srinagar,Jammu,Anantnag,Baramulla,Udhampur,Kathua",
  "LA|Ladakh": "Leh,Kargil",
  "LD|Lakshadweep": "Kavaratti",
  "PY|Puducherry": "Puducherry,Karaikal,Mahe,Yanam",
};

async function main() {
  await mongoose.connection.asPromise();
  await Promise.all([State.init(), City.init()]);

  for (const [key, cities] of Object.entries(DATA)) {
    const [code, state] = key.split("|");
    await State.updateOne({ code }, { state }, { upsert: true });
    const saved = await State.findOne({ code });
    for (const city of cities.split(",")) {
      const cityCode = `${code}-${city.toUpperCase().replace(/[^A-Z]+/g, "-")}`;
      await City.updateOne({ code: cityCode }, { city, stateId: saved._id }, { upsert: true });
    }
  }
  console.log(`${await State.countDocuments()} states and ${await City.countDocuments()} cities ready`);
}

main()
  .catch((error) => {
    console.error("Seeding failed:", error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
