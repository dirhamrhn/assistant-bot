const db = require("./config/db");
require("dotenv").config();
const { Client, GatewayIntentBits } = require("discord.js");
const cron = require("node-cron");

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ]
});

client.once("ready", () => {
  console.log("Bot Discord aktif 🔥");
});

client.on("messageCreate", (message) => {
  if (message.author.bot) return;
const content = message.content.toLowerCase();
if (content === "hadir") {

  const now = new Date();
  const hari = now.toLocaleString("en-US", { weekday: "long" });
  const tanggal = now.toISOString().split("T")[0];
  const jamSekarang = now.toTimeString().split(" ")[0];

  // CEK APAKAH ADA JADWAL SEKARANG
  db.query(
    "SELECT * FROM jadwal WHERE hari = ? AND jam_mulai <= ? AND jam_selesai >= ?",
    [hari, jamSekarang, jamSekarang],
    (err, jadwalResult) => {

      if (err) {
        console.error(err);
        return message.reply("Error cek jadwal ❌");
      }

      if (jadwalResult.length === 0) {
        return message.reply("Tidak ada mata kuliah sekarang ⛔");
      }

      const matkulAktif = jadwalResult[0].matkul;

      // CEK DOUBLE HADIR
      db.query(
        "SELECT * FROM attendance WHERE user_id = ? AND tanggal = ? AND username = ?",
        [message.author.id, tanggal, message.author.username],
        (err, results) => {

          if (err) {
            console.error(err);
            return message.reply("Terjadi kesalahan ❌");
          }

          if (results.length > 0) {
            return message.reply("Kamu sudah absen hari ini ⚠");
          }

          // INSERT HADIR
// INSERT HADIR PER MATKUL
db.query(
  "INSERT INTO attendance (user_id, username, tanggal, jam, matkul) VALUES (?, ?, ?, ?, ?)",
  [
    message.author.id,
    message.author.username,
    tanggal,
    jamSekarang,
    matkulAktif
  ],
  (err, result) => {
    if (err) {
      console.error(err);
      message.reply("Gagal menyimpan kehadiran ❌");
    } else {
      message.reply(`Hadir untuk ${matkulAktif} berhasil dicatat ✅`);
    }
  }
);

        }
      );

    }
  );
}

if (content === "list tugas") {

  db.query(
    "SELECT * FROM tasks WHERE user_id = ? ORDER BY deadline ASC",
    [message.author.id],
    (err, results) => {

      if (err) {
        console.error(err);
        return message.reply("Gagal mengambil data tugas ❌");
      }

      if (results.length === 0) {
        return message.reply("Belum ada tugas 📭");
      }

      let response = "📚 Daftar Tugas Kamu:\n\n";

      results.forEach((task, index) => {

        const deadline = new Date(task.deadline);
        const tanggal = deadline.toLocaleDateString("id-ID");
        const jam = deadline.toLocaleTimeString("id-ID", { hour: '2-digit', minute: '2-digit' });

        response += `${index + 1}️⃣ ${task.matkul}\n`;
        response += `Deadline: ${tanggal} ${jam}\n`;
        response += `Status: ${task.status}\n\n`;

      });

      message.reply(response);
    }
  );
}
// 📊 STATISTIK PER MATKUL + PERSENTASE
if (content.startsWith("statistik hadir ")) {

  const parts = message.content.split(" ");
  const matkul = parts[2];

  // Hitung total hadir matkul
    db.query(
        "SELECT COUNT(*) as total FROM attendance WHERE user_id = ? AND matkul = ?",
        [message.author.id, matkul],
    (err, hadirResult) => {

      if (err) {
        console.error(err);
        return message.reply("Gagal mengambil data ❌");
      }

      const totalHadir = hadirResult[0].total;

      if (totalHadir === 0) {
        return message.reply(`Belum ada kehadiran untuk ${matkul} ⚠`);
      }

      // Hitung total pertemuan berdasarkan data attendance semua user
      db.query(
        "SELECT COUNT(DISTINCT tanggal) as total FROM attendance WHERE matkul = ?",
        [matkul],
        (err, totalResult) => {

          if (err) {
            console.error(err);
            return message.reply("Gagal mengambil data ❌");
          }

          const totalPertemuan = totalResult[0].total;

          const persentase = Math.round((totalHadir / totalPertemuan) * 100);

          let status = "🔥 Aman!";
          if (persentase < 75) status = "⚠ Hati-hati, mendekati batas minimum!";
          if (persentase < 60) status = "🚨 Bahaya, rawan alfa!";

          message.reply(
            `📊 Statistik ${matkul}\n\n` +
            `Total Hadir: ${totalHadir}\n` +
            `Total Pertemuan: ${totalPertemuan}\n` +
            `Persentase: ${persentase}%\n\n` +
            `${status}`
          );

        }
      );

    }
  );
}
// 📊 STATISTIK KEHADIRAN
if (content === "statistik hadir") {

  db.query(
    "SELECT COUNT(*) as total FROM attendance WHERE user_id = ?",
    [message.author.id],
    (err, totalResult) => {

      if (err) {
        console.error(err);
        return message.reply("Gagal mengambil statistik ❌");
      }

      const totalHadir = totalResult[0].total;

      db.query(
        "SELECT COUNT(DISTINCT tanggal) as hari FROM attendance WHERE user_id = ?",
        [message.author.id],
        (err, hariResult) => {

          if (err) {
            console.error(err);
            return message.reply("Gagal mengambil statistik ❌");
          }

          const totalHari = hariResult[0].hari;

          let motivasi = "🔥 Konsisten terus ya!";

          if (totalHadir >= 10) motivasi = "🚀 Disiplin banget!";
          if (totalHadir >= 20) motivasi = "🏆 Kamu mahasiswa teladan!";
          if (totalHadir === 0) motivasi = "⚠ Belum pernah hadir!";

          message.reply(
            `📊 Statistik Kehadiran Kamu:\n\n` +
            `Total Hadir: ${totalHadir}\n` +
            `Hari Unik Hadir: ${totalHari}\n\n` +
            `${motivasi}`
          );

        }
      );

    }
  );
}

// HAPUS TUGAS (SELESAI)
// HAPUS TUGAS DULU
if (content.startsWith("tugas") && content.endsWith("selesai")) {

  const parts = message.content.split(" ");
  const matkul = parts[1];

  db.query(
    "DELETE FROM tasks WHERE user_id = ? AND matkul = ?",
    [message.author.id, matkul],
    (err, result) => {

      if (err) {
        console.error(err);
        return message.reply("Gagal menghapus tugas ❌");
      }

      if (result.affectedRows === 0) {
        return message.reply("Tugas tidak ditemukan ⚠");
      }

      message.reply(`Tugas ${matkul} berhasil dihapus ✅`);
    }
  );

}

// INSERT TUGAS BARU
else if (content.startsWith("tugas")) {

  const parts = message.content.split(" ");

  if (parts.length < 4) {
    return message.reply("Format: tugas NAMA_MATKUL DD-MM-YYYY HH:MM");
  }

  const matkul = parts[1];
  const tanggalInput = parts[2];
  const jamInput = parts[3];

  const [day, month, year] = tanggalInput.split("-");
  const deadline = `${year}-${month}-${day} ${jamInput}:00`;

  db.query(
    "INSERT INTO tasks (user_id, username, matkul, deadline) VALUES (?, ?, ?, ?)",
    [message.author.id, message.author.username, matkul, deadline],
    (err, result) => {
      if (err) {
        console.error(err);
        message.reply("Gagal menyimpan tugas ❌");
      } else {
        message.reply(`Tugas ${matkul} tersimpan dengan deadline ${tanggalInput} ${jamInput} ✅`);
      }
    }
  );
}
});

client.login(process.env.BOT_TOKEN);
cron.schedule("* * * * *", () => {

  const now = new Date();

  db.query(
    "SELECT * FROM tasks WHERE status = 'belum'",
    (err, results) => {

      if (err) return;

      results.forEach(task => {

        const deadline = new Date(task.deadline);
        const diffMs = deadline - now;
        const diffHours = diffMs / (1000 * 60 * 60);

        // Kalau kurang dari atau sama dengan 2 jam dan belum lewat
        if (diffHours <= 2 && diffHours > 0) {

          client.users.fetch(task.user_id)
            .then(user => {
              user.send(`⏰ Halo! Deadline tugas ${task.matkul} kurang dari 2 jam lagi!`);
            })
            .catch(() => {});

          // Update supaya tidak spam
          db.query(
            "UPDATE tasks SET status = 'diingatkan' WHERE id = ?",
            [task.id]
          );
        }

      });

    }
  );

});
cron.schedule("* * * * *", () => {

  const now = new Date();
  const hari = now.toLocaleString("en-US", { weekday: "long" });

  const channel = client.channels.cache.get(process.env.CHANNEL_ID);
  if (!channel) return;

  db.query(
    "SELECT * FROM jadwal WHERE hari = ?",
    [hari],
    (err, results) => {

      if (err) return;

      results.forEach(jadwal => {

        const jamMulai = new Date();
        const [hour, minute] = jadwal.jam_mulai.split(":");

        jamMulai.setHours(parseInt(hour), parseInt(minute), 0, 0);

        const diffMs = jamMulai - now;
        const diffMinutes = diffMs / (1000 * 60);
        const roundedMinutes = Math.floor(diffMinutes);

        // 🔔 NOTIF 1 JAM
        if (roundedMinutes === 60 && !jadwal.notif_1jam) {

          channel.send(
            `⏰ <@${process.env.MY_USER_ID}> siap-siap matkul **${jadwal.matkul}** 1 jam lagi!`
          );

          db.query(
            "UPDATE jadwal SET notif_1jam = TRUE WHERE id = ?",
            [jadwal.id]
          );
        }

        // 🔔 NOTIF 30 MENIT
        if (roundedMinutes === 30 && !jadwal.notif_30menit) {

          channel.send(
            `📢 <@${process.env.MY_USER_ID}> 30 menit lagi matkul **${jadwal.matkul}** dimulai!`
          );

          db.query(
            "UPDATE jadwal SET notif_30menit = TRUE WHERE id = ?",
            [jadwal.id]
          );
        }

      });

    }
  );

});

cron.schedule("0 0 * * *", () => {

  db.query(
    "UPDATE jadwal SET notif_1jam = FALSE, notif_30menit = FALSE"
  );

});