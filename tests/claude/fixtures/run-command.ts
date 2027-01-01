// Udaje aplikację: uruchamia polecenie z argumentu, żeby test mógł ją zamknąć w trakcie jego pracy.
import { runCommand } from '../../../src/claude/command.js';

await runCommand(process.argv[2] ?? '', '');
