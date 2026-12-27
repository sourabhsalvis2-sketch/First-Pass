import { redirect } from 'next/navigation';

// The rules are on More now. Links people saved or shared keep working.
export default function Rules() {
  redirect('/more');
}
