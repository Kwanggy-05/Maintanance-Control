import assert from 'node:assert/strict';
import test from 'node:test';

import {
  filterTeamMembers,
  maskEmployeeCode,
  maskPersonName,
  memberInitial,
  parseWorkingWith,
  serializeWorkingWith,
} from '../src/sections/maintenance-control/ticket-team-utils.ts';

test('maskPersonName masks the surname while keeping the first name', () => {
  assert.equal(maskPersonName('ธนากร วัฒนากูล'), 'ธนากร ว*******');
  assert.equal(maskPersonName('สมชาย'), 'สม***');
  assert.equal(maskPersonName('  '), '-');
});

test('maskEmployeeCode keeps the first three characters and masks the rest', () => {
  assert.equal(maskEmployeeCode('0188402109'), '018*******');
  assert.equal(maskEmployeeCode('123'), '123');
  assert.equal(maskEmployeeCode(''), '');
});

test('workingWith parsing and serialization dedupe names while keeping order', () => {
  assert.deepEqual(parseWorkingWith(''), []);
  assert.deepEqual(parseWorkingWith('กิตติพงษ์ จันทรา, อนุชา มงคล'), [
    'กิตติพงษ์ จันทรา',
    'อนุชา มงคล',
  ]);
  assert.deepEqual(parseWorkingWith(' ก , ข , ก , '), ['ก', 'ข']);
  assert.equal(serializeWorkingWith(['ก', 'ข', 'ก']), 'ก, ข');
});

test('filterTeamMembers searches code, name, nickname, department, position and section', () => {
  const members = [
    {
      employeeCode: '0188402109',
      fullName: 'ธนากร วัฒนากูล',
      nickname: 'ต้น',
      department: 'วิศวกรรมคลัง',
      position: 'หัวหน้าซ่อมบำรุง',
      section: 'ส่วนงาน Support ASRS',
    },
    {
      employeeCode: '0191203344',
      fullName: 'กิตติพงษ์ จันทรา',
      nickname: 'กอล์ฟ',
      department: 'เทคนิคอาคาร',
      position: 'ช่างไฟฟ้าอาวุโส',
    },
  ];
  assert.equal(filterTeamMembers(members, '0191').length, 1);
  assert.equal(filterTeamMembers(members, 'กอล์ฟ')[0].fullName, 'กิตติพงษ์ จันทรา');
  assert.equal(filterTeamMembers(members, 'ASRS')[0].fullName, 'ธนากร วัฒนากูล');
  assert.equal(filterTeamMembers(members, 'ช่างไฟฟ้า')[0].fullName, 'กิตติพงษ์ จันทรา');
  assert.equal(filterTeamMembers(members, 'ไม่พบ').length, 0);
  assert.equal(filterTeamMembers(members, '  ').length, 2);
});

test('memberInitial picks the first character of the full name', () => {
  assert.equal(memberInitial('ธนากร วัฒนากูล', 'ต้น'), 'ธ');
  assert.equal(memberInitial('', 'ต้น'), 'ต');
  assert.equal(memberInitial('', ''), '?');
});
