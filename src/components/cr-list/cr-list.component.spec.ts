import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CrListComponent } from './cr-list.component';
import { SessionService } from '../../session/session.service';
import { users } from '../../api/fixtures';
import { CrApiService } from '../../api/cr-api.service';
import { ReqUser } from '../../models/cr.models';

const flush = () => new Promise((r) => setTimeout(r, 0));

async function render(user: ReqUser): Promise<ComponentFixture<CrListComponent>> {
	TestBed.configureTestingModule({
		imports: [CrListComponent],
		providers: [{ provide: SessionService, useValue: { user } }],
	});
	await TestBed.compileComponents();
	const fixture = TestBed.createComponent(CrListComponent);
	fixture.detectChanges(); // ngOnInit -> load()
	await flush(); // let the mock API resolve
	fixture.detectChanges(); // render the loaded/empty state
	return fixture;
}

describe('CrListComponent', () => {
	it('renders a row per change request in the user org', async () => {
		const fixture = await render(users.approver);
		expect(fixture.nativeElement.querySelectorAll('.cr-list__row').length).toBe(3); // org-alpha: CR-1, CR-2, CR-3
	});

	it('shows the empty state when the org has no change requests', async () => {
		const fixture = await render({ id: 'x', orgCode: 'org-empty', policies: ['cr_r_o'] });
		expect(fixture.nativeElement.querySelector('.cr-list__empty')).not.toBeNull();
		expect(fixture.nativeElement.querySelector('.cr-list__table')).toBeNull();
	});

	it('filters rendered rows by status', async () => {
		const fixture = await render(users.approver);
		const filter: HTMLSelectElement = fixture.nativeElement.querySelector('.cr-list__filter');

		filter.value = 'PENDING_APPROVAL';
		filter.dispatchEvent(new Event('change'));
		fixture.detectChanges();

		const rows = fixture.nativeElement.querySelectorAll('.cr-list__row');

		expect(rows.length).toBe(1);
		expect(rows[0].textContent).toContain('CR-1');
	});

	it('renders an empty message when no rows match the active status', async () => {
		const fixture = await render(users.approver);
		const filter: HTMLSelectElement = fixture.nativeElement.querySelector('.cr-list__filter');

		filter.value = 'CANCELLED';
		filter.dispatchEvent(new Event('change'));
		fixture.detectChanges();

		expect(fixture.nativeElement.querySelector('.cr-list__filtered-empty')).not.toBeNull();
		expect(fixture.nativeElement.querySelector('.cr-list__table')).toBeNull();
	});

	it('renders an error state when loading fails', async () => {
		const fixture = await render(users.approver);
		TestBed.inject(CrApiService).failNext = true;

		await fixture.componentInstance.load();
		fixture.detectChanges();

		expect(fixture.nativeElement.querySelector('.cr-list__error').textContent).toContain('Network error');
		expect(fixture.nativeElement.querySelector('.cr-list__table')).toBeNull();
	});

	it('renders a loading state while change requests are pending', async () => {
		const fixture = await render(users.approver);
		jest.spyOn(TestBed.inject(CrApiService), 'listChangeRequests').mockReturnValue(new Promise(() => undefined));

		void fixture.componentInstance.load();
		fixture.detectChanges();

		expect(fixture.nativeElement.querySelector('.cr-list__loading')).not.toBeNull();
		expect(fixture.nativeElement.querySelector('.cr-list__table')).toBeNull();
	});
});
