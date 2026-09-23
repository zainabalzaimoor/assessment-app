import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CrDetailComponent } from './cr-detail.component';
import { SessionService } from '../../session/session.service';
import { users } from '../../api/fixtures';
import { CrApiService } from '../../api/cr-api.service';
import { ReqUser } from '../../models/cr.models';

const flush = () => new Promise((r) => setTimeout(r, 0));

async function render(user: ReqUser, id: string, configureApi?: (api: CrApiService) => void): Promise<ComponentFixture<CrDetailComponent>> {
	TestBed.configureTestingModule({
		imports: [CrDetailComponent],
		providers: [{ provide: SessionService, useValue: { user } }],
	});
	await TestBed.compileComponents();
	configureApi?.(TestBed.inject(CrApiService));
	const fixture = TestBed.createComponent(CrDetailComponent);
	fixture.componentRef.setInput('id', id);
	fixture.detectChanges(); // ngOnChanges -> load()
	await flush(); // let the mock API resolve
	fixture.detectChanges(); // render the loaded state
	return fixture;
}

describe('CrDetailComponent', () => {
	it('loads and renders the change request title', async () => {
		const fixture = await render(users.approver, 'CR-1');
		expect(fixture.nativeElement.querySelector('.cr-detail__header h2').textContent).toContain('Add 1 unit of SKU-A');
	});

	it('reloads the detail when the selected change request changes', async () => {
		const fixture = await render(users.approver, 'CR-1');

		fixture.componentRef.setInput('id', 'CR-2');
		fixture.detectChanges();
		await flush();
		fixture.detectChanges();

		expect(fixture.nativeElement.querySelector('.cr-detail__header h2').textContent).toContain('Replace SKU-B supplier');
	});

	it('renders loading while the change request is pending', async () => {
		const fixture = await render(users.approver, 'CR-1');
		jest.spyOn(TestBed.inject(CrApiService), 'getChangeRequest').mockReturnValue(new Promise(() => undefined));

		void fixture.componentInstance.load();
		fixture.detectChanges();

		expect(fixture.nativeElement.querySelector('.cr-detail__loading')).not.toBeNull();
		expect(fixture.nativeElement.querySelector('.cr-detail__header')).toBeNull();
	});

	it('retries successfully after the initial load fails', async () => {
		const fixture = await render(users.approver, 'CR-1', (api) => {
			api.failNext = true;
		});

		expect(fixture.nativeElement.querySelector('.cr-detail__error')).not.toBeNull();
		fixture.nativeElement.querySelector('.cr-detail__error button').click();
		fixture.detectChanges();
		await flush();
		fixture.detectChanges();

		expect(fixture.nativeElement.querySelector('.cr-detail__header h2').textContent).toContain('Add 1 unit of SKU-A');
		expect(fixture.nativeElement.querySelector('.cr-detail__error')).toBeNull();
	});

	it('renders the line-item diff and monetary totals', async () => {
		const fixture = await render(users.approver, 'CR-1');
		const rows = fixture.nativeElement.querySelectorAll('.cr-diff__row');

		expect(rows.length).toBe(2);
		expect(rows[0].getAttribute('data-kind')).toBe('changed');
		expect(rows[0].textContent).toContain('SKU-A');
		expect(rows[1].getAttribute('data-kind')).toBe('unchanged');
		expect(fixture.nativeElement.querySelector('.cr-detail__totals').textContent).toContain('USD 8,000.00');
		expect(fixture.nativeElement.querySelector('.cr-detail__totals').textContent).toContain('USD 8,500.00');
		expect(fixture.nativeElement.querySelector('.cr-detail__delta').textContent).toContain('USD 500.00');
	});

	it('disables Approve for a read-only viewer on a pending CR', async () => {
		const fixture = await render(users.viewer, 'CR-1'); // viewer: cr_r_o only; CR-1 is PENDING_APPROVAL
		const approveBtn: HTMLButtonElement = fixture.nativeElement.querySelector('.cr-actions__approve');
		expect(approveBtn.disabled).toBe(true);
	});

	it('does not offer actions for a change request that is not pending approval', async () => {
		const fixture = await render(users.approver, 'CR-2');
		const approveButton: HTMLButtonElement = fixture.nativeElement.querySelector('.cr-actions__approve');

		expect(approveButton.disabled).toBe(true);
		expect(fixture.nativeElement.querySelector('.cr-actions__reject')).toBeNull();
	});

	it('renders the timeline oldest first', async () => {
		const fixture = await render(users.approver, 'CR-1');
		const actions = Array.from(fixture.nativeElement.querySelectorAll('.cr-timeline__action')).map((element) =>
			(element as HTMLElement).textContent?.trim(),
		);

		expect(actions).toEqual(['CREATE', 'SUBMIT', 'SEND_FOR_APPROVAL']);
	});

	it('keeps Reject disabled for a whitespace-only reason', async () => {
		const fixture = await render(users.approver, 'CR-1');
		const reason: HTMLTextAreaElement = fixture.nativeElement.querySelector('.cr-actions__reason');

		reason.value = '   ';
		reason.dispatchEvent(new Event('input'));
		fixture.detectChanges();

		const rejectButton: HTMLButtonElement = fixture.nativeElement.querySelector('.cr-actions__reject-btn');
		expect(rejectButton.disabled).toBe(true);
	});

	it('approves a pending change request and updates the rendered view', async () => {
		const fixture = await render(users.approver, 'CR-1');
		const approveButton: HTMLButtonElement = fixture.nativeElement.querySelector('.cr-actions__approve');

		approveButton.click();
		fixture.detectChanges();
		await flush();
		fixture.detectChanges();

		expect(fixture.nativeElement.querySelector('.cr-status').textContent).toContain('APPROVED');
		expect(fixture.nativeElement.querySelector('.cr-actions__approve').disabled).toBe(true);
		expect(fixture.nativeElement.querySelector('.cr-timeline__entry:last-child').textContent).toContain('APPROVE');
	});

	it('rejects a pending change request with a reason', async () => {
		const fixture = await render(users.approver, 'CR-1');
		const reason: HTMLTextAreaElement = fixture.nativeElement.querySelector('.cr-actions__reason');

		reason.value = 'Incorrect quantity';
		reason.dispatchEvent(new Event('input'));
		fixture.detectChanges();

		const rejectButton: HTMLButtonElement = fixture.nativeElement.querySelector('.cr-actions__reject-btn');
		rejectButton.click();
		fixture.detectChanges();
		await flush();
		fixture.detectChanges();

		expect(fixture.nativeElement.querySelector('.cr-status').textContent).toContain('REJECTED');
		expect(fixture.nativeElement.querySelector('.cr-actions__reject')).toBeNull();
		expect(fixture.nativeElement.querySelector('.cr-timeline__entry:last-child').textContent).toContain('Incorrect quantity');
	});

	it('shows an error and restores actions when approval fails', async () => {
		const fixture = await render(users.approver, 'CR-1');
		TestBed.inject(CrApiService).failNext = true;

		const approveButton: HTMLButtonElement = fixture.nativeElement.querySelector('.cr-actions__approve');
		approveButton.click();
		fixture.detectChanges();
		await flush();
		fixture.detectChanges();

		expect(fixture.nativeElement.querySelector('.cr-actions__error').textContent).toContain('Network error');
		expect(fixture.nativeElement.querySelector('.cr-status').textContent).toContain('PENDING_APPROVAL');
		expect(fixture.nativeElement.querySelector('.cr-actions__approve').disabled).toBe(false);
	});

	it('shows an error and preserves the reason when rejection fails', async () => {
		const fixture = await render(users.approver, 'CR-1');
		TestBed.inject(CrApiService).failNext = true;
		const reason: HTMLTextAreaElement = fixture.nativeElement.querySelector('.cr-actions__reason');

		reason.value = 'Incorrect quantity';
		reason.dispatchEvent(new Event('input'));
		fixture.detectChanges();
		fixture.nativeElement.querySelector('.cr-actions__reject-btn').click();
		fixture.detectChanges();
		await flush();
		fixture.detectChanges();

		expect(fixture.nativeElement.querySelector('.cr-actions__error').textContent).toContain('Network error');
		expect(fixture.nativeElement.querySelector('.cr-status').textContent).toContain('PENDING_APPROVAL');
		expect(fixture.nativeElement.querySelector('.cr-actions__reason').value).toBe('Incorrect quantity');
		expect(fixture.nativeElement.querySelector('.cr-actions__reject-btn').disabled).toBe(false);
	});

	it('disables actions and prevents duplicate approval while submitting', async () => {
		const fixture = await render(users.approver, 'CR-1');
		const api = TestBed.inject(CrApiService);
		const approve = jest.spyOn(api, 'approve').mockReturnValue(new Promise(() => undefined));
		const approveButton: HTMLButtonElement = fixture.nativeElement.querySelector('.cr-actions__approve');

		approveButton.click();
		fixture.detectChanges();
		approveButton.click();

		expect(approveButton.disabled).toBe(true);
		expect(approve).toHaveBeenCalledTimes(1);
	});

	it('renders an error when the change request is outside the user organization', async () => {
		const fixture = await render(users.otherOrg, 'CR-1');

		expect(fixture.nativeElement.querySelector('.cr-detail__error').textContent).toContain('Not found');
		expect(fixture.nativeElement.querySelector('.cr-detail__header')).toBeNull();
	});
});
