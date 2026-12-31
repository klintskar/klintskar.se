// Addresses and phone numbers are stored scrambled, so that programs that read the pages or the scripts do not find
// them. To make a new one: node -e 'console.log(btoa([...process.argv[1]].reverse().join("")))' name@example.com
export function reveal(code: string) {
  return [...atob(code)].reverse().join("");
}
