export function el(tag, props = {}, children = []) {
  const element = document.createElement(tag);

  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null) continue;

    if (key === "className") {
      element.className = value;
    } else if (key === "text") {
      element.textContent = value;
    } else if (key === "onClick") {
      element.addEventListener("click", value);
    } else if (key === "onInput") {
      element.addEventListener("input", value);
    } else if (key === "onChange") {
      element.addEventListener("change", value);
    } else if (key === "disabled" || key === "required") {
      element[key] = value;
    } else {
      element.setAttribute(key, value);
    }
  }

  const childList = Array.isArray(children) ? children : [children];

  for (const child of childList) {
    if (child === null || child === undefined) continue;

    if (child instanceof Node) {
      element.appendChild(child);
    } else {
      element.appendChild(document.createTextNode(String(child)));
    }
  }

  return element;
}

export function formatPrice(amount) {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(amount / 100);
}
