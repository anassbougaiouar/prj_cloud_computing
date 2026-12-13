import http from 'k6/http';
import {check, sleep} from 'k6';

const base = __ENV.BASE_URL || 'http://localhost:8080';
export const options = {
  scenarios: {charge_progressive: {executor: 'ramping-vus', startVUs: 1, stages: [
    {duration: '30s', target: 5}, {duration: '60s', target: 20}, {duration: '30s', target: 0},
  ]}},
  thresholds: {http_req_duration: ['p(95)<2000']},
};

export default function () {
  const headers = __ENV.TOKEN ? {Authorization: `Bearer ${__ENV.TOKEN}`} : {};
  const res = http.get(`${base}/api/products`, {headers, tags: {scenario: 'load'}});
  check(res, {'réponse métier ou quota explicite': r => [200, 429].includes(r.status)});
  sleep(0.1);
}
