import http from 'k6/http';
import {check, sleep} from 'k6';

const base = __ENV.BASE_URL || 'http://localhost:8080';
export const options = {
  vus: 2,
  duration: '30s',
  thresholds: {http_req_duration: ['p(95)<1000'], checks: ['rate>0.95']},
};

export default function () {
  const headers = __ENV.TOKEN ? {Authorization: `Bearer ${__ENV.TOKEN}`} : {};
  const res = http.get(`${base}/api/products`, {headers, tags: {scenario: 'normal'}});
  check(res, {'réponse API 200': r => r.status === 200});
  sleep(1);
}
