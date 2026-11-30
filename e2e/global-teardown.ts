import { readServerLogProblems, SERVER_LOG } from './server-log.ts';

export default function globalTeardown(): void {
  const problems = readServerLogProblems();
  if (problems.length > 0) {
    throw new Error(`The server logged ${problems.length} warning or error line(s) in ${SERVER_LOG}:\n${problems.join('\n')}`);
  }
}
