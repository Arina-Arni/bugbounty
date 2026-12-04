// Prepared snippets for the demo. Each one hides several real, common bugs.

export const SAMPLES = [
  {
    id: 'cart',
    language: 'javascript',
    name: 'Shopping cart',
    blurb: 'Typo, null access, async forEach, loose equality',
    code: `// Shopping cart: add up the order and show the total
function getCartTotal(items) {
  let total = 0;
  const discount = 0.1;
  for (var i = 0; i < items.length; i++) {
    total += items[i].price * items[i].qty;
  }
  if (total == 0) {
    console.log("Cart is empty");
  }
  return totl;
}

function showTotal(items) {
  const label = document.querySelector("#cart-total");
  label.textContent = "Total: $" + getCartTotal(items).toFixed(2);
}

async function saveOrders(orders) {
  orders.forEach(async (order) => {
    await fetch("/api/orders", { method: "POST", body: JSON.stringify(order) });
  });
}

if (typeof showTotal === "fuction") {
  showTotal([{ price: 10, qty: 2 }]);
}
`,
  },
  {
    id: 'api',
    language: 'javascript',
    name: 'User API',
    blurb: 'Missing await, assignment in if, duplicate key, dead code',
    code: `// Load a user from the API and find the admin
async function loadUser(id) {
  const res = await fetch(\`/api/users/\${id}\`);
  const data = res.json();
  if (data.age = 18) {
    return { name: data.name, name: data.fullName };
  }
  return data;
  console.log("loaded", id);
}

function findAdmin(users) {
  const admin = users.find((u) => u.role === "admin");
  return admin.email;
}

const ids = [1, 2, 3];
const names = ids.map((id) => {
  loadUser(id);
});

try {
  JSON.parse(localStorage.getItem("settings"));
} catch (err) {}
`,
  },
  {
    id: 'python',
    language: 'python',
    name: 'Python helpers',
    blurb: 'Mutable default, None access, bare except, is vs ==',
    code: `# Small helpers for a shop backend
import os
import json
import re

def add_item(item, cart=[]):
    cart.append(item)
    return cart

def parse_price(text):
    match = re.search(r"\\$(\\d+)", text)
    return int(match.group(1))

def load_config(path):
    try:
        with open(path) as f:
            return json.load(f)
    except:
        pass

def greet(user):
    if user == None:
        print("no user")
        return
    if user.role is "admin":
        print("Welcome back {user.name}")
    list = [user.name, user.email]
    return list
`,
  },
  {
    id: 'cpp',
    language: 'cpp',
    name: 'C++ Order Processor',
    blurb: 'Null pointer deref, off-by-one, strcpy overflow, endl in loop',
    code: `// Process customer orders in C++
#include <iostream>
#include <vector>
#include <cstring>
using namespace std;

void printOrders(vector<int> orders) {
  int total;
  int* ptr = nullptr;
  if (orders.size() = 0) {
    cout << *ptr << endl;
  }
  for (int i = 0; i <= orders.size(); i++) {
    cout << orders[i] << endl;
  }
  double avg = 5 / 2;
  char buf[16];
  strcpy(buf, "customer_order_payload");
  cout << total + avg << endl;
}
`,
  },
];

/** A partly fixed version of the cart sample, with one new bug, for the Compare page. */
export const COMPARE_AFTER = `// Shopping cart: add up the order and show the total
function getCartTotal(items) {
  let total = 0;
  for (let i = 0; i < items.length; i++) {
    total += items[i].price * items[i].qty;
  }
  if (total === 0) {
    console.log("Cart is empty");
  }
  return total;
}

function showTotal(items) {
  const label = document.querySelector("#cart-total");
  if (label) label.textContent = "Total: $" + getCartTotal(items).toFixed(2);
}

async function saveOrders(orders) {
  for (const order of orders) {
    const res = fetch("/api/orders", { method: "POST", body: JSON.stringify(order) });
    console.log(res.status);
  }
}

if (typeof showTotal === "function") {
  showTotal([{ price: 10, qty: 2 }]);
}
`;

/** A partly fixed version of the Python sample, with one new bug (another mutable default). */
export const PY_COMPARE_AFTER = `# Small helpers for a shop backend
import json
import re

def add_item(item, cart=None):
    if cart is None:
        cart = []
    cart.append(item)
    return cart

def parse_price(text):
    match = re.search(r"\$(\d+)", text)
    if match is None:
        return None
    return int(match.group(1))

def apply_discount(price, codes={}):
    return price * codes.get("SALE", 1)

def load_config(path):
    try:
        with open(path) as f:
            return json.load(f)
    except Exception:
        pass

def greet(user):
    if user is None:
        return
    if user.role == "admin":
        print(f"Welcome back {user.name}")
    names = [user.name, user.email]
    return names
`;

export const CPP_COMPARE_AFTER = `// Process customer orders in C++
#include <iostream>
#include <vector>
#include <string>

void printOrders(const std::vector<int>& orders) {
  int total = 0;
  if (orders.size() == 0) {
    return;
  }
  for (size_t i = 0; i < orders.size(); i++) {
    std::cout << orders[i] << '\\n';
    total += orders[i];
  }
  double avg = 5.0 / 2;
  std::string buf = "customer_order_payload";
  std::cout << total + avg << '\\n';
}
`;

/** Before/after pairs for the Compare page, one per language. */
export const COMPARE_EXAMPLES = {
  javascript: { before: SAMPLES[0].code, after: COMPARE_AFTER },
  python: { before: SAMPLES[2].code, after: PY_COMPARE_AFTER },
  cpp: { before: SAMPLES[3].code, after: CPP_COMPARE_AFTER },
};
