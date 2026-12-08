#!/usr/bin/env node
import bcrypt from 'bcryptjs';
import readline from 'node:readline';

const SALT_ROUNDS = 10;

async function generateHash(staffId, password) {
  if (!password || password.length < 4) {
    console.error('Lỗi: Mật khẩu/PIN phải có ít nhất 4 ký tự.');
    process.exit(1);
  }
  const hash = await bcrypt.hash(password, SALT_ROUNDS);
  console.log('\n--- KẾT QUẢ BCRYPT HASH ---');
  console.log(`Hash: ${hash}`);
  if (staffId) {
    console.log(`\nDán đoạn sau vào biến STAFF_ACCOUNTS trong .env.local (hoặc Vercel):`);
    console.log(`${staffId.trim().toUpperCase()}:${hash}`);
  } else {
    console.log(`\nĐịnh dạng STAFF_ACCOUNTS: MA_NV:${hash}`);
  }
  console.log('---------------------------\n');
}

const args = process.argv.slice(2);

if (args.length >= 2) {
  await generateHash(args[0], args[1]);
} else if (args.length === 1) {
  await generateHash('', args[0]);
} else {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  const ask = (question) =>
    new Promise((resolve) => rl.question(question, (answer) => resolve(answer)));

  try {
    const staffId = await ask('Nhập mã nhân viên (ví dụ NV001): ');
    const password = await ask('Nhập mật khẩu hoặc PIN cho nhân viên: ');
    rl.close();
    await generateHash(staffId, password);
  } catch (err) {
    rl.close();
    console.error('Không thể đọc dữ liệu:', err);
    process.exit(1);
  }
}
