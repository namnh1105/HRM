import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const repositoryRoot = resolve(fileURLToPath(new URL('.', import.meta.url)), '..', '..');

function readRepositoryFile(path) {
  return readFileSync(resolve(repositoryRoot, path), 'utf8');
}

test('A08.1.1 leave creation derives ownership from the authenticated user', () => {
  const dto = readRepositoryFile('HRM_BE/src/main/java/com/hainam/worksphere/leave/dto/request/CreateLeaveRequestDto.java');
  const controller = readRepositoryFile('HRM_BE/src/main/java/com/hainam/worksphere/leave/controller/LeaveRequestController.java');
  const service = readRepositoryFile('HRM_BE/src/main/java/com/hainam/worksphere/leave/service/LeaveRequestService.java');

  assert.doesNotMatch(dto, /\b(employeeId|userId|createdBy|status|approverId)\b/);
  assert.match(controller, /employeeService\.getEmployeeByUserId\(userPrincipal\.getId\(\)\)/);
  assert.match(controller, /leaveRequestService\.createLeaveRequest\(employee\.getId\(\), request\)/);
  assert.match(service, /\.employee\(employee\)[\s\S]*?\.createdBy\(employeeId\)/);
});
